using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

namespace Groma.CSharpScanner;

public sealed record SourceReference(string File, IReadOnlyList<string> Symbols);
public sealed record OutlineRequest(string Root, IReadOnlyList<SourceReference> References);
public sealed record CodeSymbol(string Name, int Line, string Visibility, bool Entry);
public sealed record CodeDeclaration(string Name, int Line, string Visibility, bool Entry,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<CodeSymbol>? Members = null)
{
    public string Kind => Members is null ? "function" : "type";
}
public sealed record CodeFile(string File, IReadOnlyList<CodeDeclaration> Declarations);

/// <summary>
/// The source outline of Code references. Ordinary C# files list their types and delegates with their members.
/// Razor templates first compile to C# in memory. Only the methods written in the template enter its outline.
/// </summary>
public static class SourceOutline
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public static string Run(string request, CancellationToken cancellationToken)
    {
        OutlineRequest parsed = JsonSerializer.Deserialize<OutlineRequest>(request, JsonOptions)
            ?? throw new ArgumentException("An outline request is required.");
        return JsonSerializer.Serialize(Read(parsed, cancellationToken), JsonOptions) + "\n";
    }

    public static CodeFile[] Read(OutlineRequest request, CancellationToken cancellationToken = default) => request.References
        .Select(reference => new CodeFile(reference.File, Declarations(request.Root, reference, cancellationToken)))
        .Where(file => file.Declarations.Count > 0)
        .ToArray();

    private static CodeDeclaration[] Declarations(string root, SourceReference reference, CancellationToken cancellationToken)
    {
        string path = Path.Combine(root, reference.File);
        string text = File.ReadAllText(path);
        if (RazorTemplate.IsTemplate(path))
        {
            var code = RazorTemplate.Compile(path, text, root, "Templates", cancellationToken);
            var view = CSharpSyntaxTree.ParseText(code, cancellationToken: cancellationToken).GetRoot(cancellationToken);
            return RazorTemplate.Methods(view).Select(method =>
            {
                string name = method.Identifier.ValueText;
                int line = method.Identifier.GetLocation().GetMappedLineSpan().StartLinePosition.Line + 1;
                return new CodeDeclaration(name, line, Visibility(method.Modifiers, "private"), reference.Symbols.Contains(name));
            }).ToArray();
        }
        SyntaxTree tree = CSharpSyntaxTree.ParseText(text, cancellationToken: cancellationToken);
        return TopLevel(tree.GetCompilationUnitRoot(cancellationToken).Members).Select(declaration => TypeOf(declaration, reference)).ToArray();
    }

    /// <summary>Type and delegate declarations; namespaces are transparent and nested types are not listed.</summary>
    internal static IEnumerable<MemberDeclarationSyntax> TopLevel(SyntaxList<MemberDeclarationSyntax> members)
    {
        foreach (MemberDeclarationSyntax member in members)
        {
            if (member is BaseNamespaceDeclarationSyntax block)
                foreach (MemberDeclarationSyntax nested in TopLevel(block.Members)) yield return nested;
            else if (member is BaseTypeDeclarationSyntax or DelegateDeclarationSyntax) yield return member;
        }
    }

    /// <summary>Enums and delegates are types without members.</summary>
    private static CodeDeclaration TypeOf(MemberDeclarationSyntax declaration, SourceReference reference)
    {
        SyntaxToken name = declaration is DelegateDeclarationSyntax callable ? callable.Identifier : ((BaseTypeDeclarationSyntax)declaration).Identifier;
        CodeSymbol[] members = declaration is TypeDeclarationSyntax type ? Members(type, reference) : [];
        return new CodeDeclaration(name.ValueText, Line(name), Visibility(declaration.Modifiers, "internal"), reference.Symbols.Contains(name.ValueText), members);
    }

    /// <summary>Every declared method, constructor, finalizer and operator. A Code link names a member as <c>Type.Member</c>.</summary>
    private static CodeSymbol[] Members(TypeDeclarationSyntax type, SourceReference reference)
    {
        string defaultVisibility = type is InterfaceDeclarationSyntax ? "public" : "private";
        return Methods(type).Select(member =>
        {
            (string name, SyntaxToken token) = MemberName(member);
            bool entry = reference.Symbols.Contains($"{type.Identifier.ValueText}.{name}");
            return new CodeSymbol(name, Line(token), Visibility(member.Modifiers, defaultVisibility), entry);
        }).ToArray();
    }

    /// <summary>Methods declared in the body, including those of C# 14 extension blocks, in source order.</summary>
    private static IEnumerable<BaseMethodDeclarationSyntax> Methods(TypeDeclarationSyntax type) => type.Members.SelectMany(member => member switch
    {
        BaseMethodDeclarationSyntax method => [method],
        ExtensionBlockDeclarationSyntax extension => extension.Members.OfType<BaseMethodDeclarationSyntax>(),
        _ => [],
    });

    private static (string Name, SyntaxToken Token) MemberName(BaseMethodDeclarationSyntax member) => member switch
    {
        MethodDeclarationSyntax method => (method.Identifier.ValueText, method.Identifier),
        ConstructorDeclarationSyntax constructor => (constructor.Identifier.ValueText, constructor.Identifier),
        DestructorDeclarationSyntax finalizer => ($"~{finalizer.Identifier.ValueText}", finalizer.Identifier),
        OperatorDeclarationSyntax op => ($"operator {op.OperatorToken.Text}", op.OperatorKeyword),
        ConversionOperatorDeclarationSyntax conversion => ($"{conversion.ImplicitOrExplicitKeyword.Text} operator {conversion.Type}", conversion.OperatorKeyword),
        _ => throw new InvalidDataException($"Unsupported C# method declaration: {member.Kind()}."),
    };

    /// <summary>Any access that admits subtypes is protected; a file-local type is private to its file.</summary>
    private static string Visibility(SyntaxTokenList modifiers, string defaultVisibility) =>
        modifiers.Any(SyntaxKind.PublicKeyword) ? "public"
        : modifiers.Any(SyntaxKind.ProtectedKeyword) ? "protected"
        : modifiers.Any(SyntaxKind.InternalKeyword) ? "internal"
        : modifiers.Any(SyntaxKind.PrivateKeyword) || modifiers.Any(SyntaxKind.FileKeyword) ? "private"
        : defaultVisibility;

    private static int Line(SyntaxToken token) => token.GetLocation().GetLineSpan().StartLinePosition.Line + 1;
}
