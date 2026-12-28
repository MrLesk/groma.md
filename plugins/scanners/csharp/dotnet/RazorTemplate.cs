using System.Diagnostics.CodeAnalysis;
using System.Text;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using Microsoft.CodeAnalysis.Diagnostics;
using Microsoft.CodeAnalysis.Text;
using Microsoft.NET.Sdk.Razor.SourceGenerators;

namespace Groma.CSharpScanner;

/// <summary>
/// The worker's own Razor compiler translates one template into C# in memory. Its #line directives
/// mark the code written in the template. The generated view class and render method have no such mapping.
/// </summary>
internal sealed class RazorTemplate(string path, SourceText source) : AdditionalText
{
    public override string Path => path;
    public override SourceText GetText(CancellationToken cancellationToken = default) => source;

    public static bool IsTemplate(string file) =>
        file.EndsWith(".cshtml", StringComparison.OrdinalIgnoreCase) || file.EndsWith(".razor", StringComparison.OrdinalIgnoreCase);

    public static bool Supports(string sdk) => sdk.ToLowerInvariant() is
        "microsoft.net.sdk.web" or "microsoft.net.sdk.razor" or "microsoft.net.sdk.blazorwebassembly";

    public static string DefaultItemSetting(string file) => file.EndsWith(".razor", StringComparison.OrdinalIgnoreCase)
        ? "EnableDefaultRazorComponentItems" : "EnableDefaultRazorGenerateItems";

    /// <summary>A Razor mapping can start with generated code such as Write( before the authored expression.</summary>
    public static int? WrittenLine(Location location)
    {
        var mapped = location.GetMappedLineSpan();
        if (!mapped.HasMappedPath) return null;
        var start = location.GetLineSpan().StartLinePosition;
        if (location.SourceTree!.GetLineMappings().Any(mapping =>
            mapping.Span.Start.Line == start.Line && mapping.CharacterOffset > start.Character)) return null;
        return mapped.StartLinePosition.Line + 1;
    }

    public static IEnumerable<MethodDeclarationSyntax> Methods(SyntaxNode root) =>
        root.DescendantNodes().OfType<MethodDeclarationSyntax>()
            .Where(method => method.Identifier.GetLocation().GetMappedLineSpan().HasMappedPath);

    public static ScanSymbol[] Symbols(string file, SyntaxNode root) => Methods(root)
        .Select(method => new ScanSymbol(OperationId.Of(file, method), method.Identifier.ValueText, "method")).ToArray();

    public static SourceText Compile(string file, string text, string directory, string rootNamespace, CancellationToken token)
    {
        // The compiler embeds the path in its output. Keep operation IDs independent of the checkout.
        string targetPath = System.IO.Path.GetRelativePath(directory, file).Replace('\\', '/');
        var template = new RazorTemplate(targetPath, SourceText.From(text, Encoding.UTF8));
        var driver = CSharpGeneratorDriver.Create([new RazorSourceGenerator().AsSourceGenerator()], [template],
            optionsProvider: new TemplateSettings(targetPath, rootNamespace));
        // No generators, packages or build targets from the scanned project are loaded.
        var result = driver.RunGenerators(CSharpCompilation.Create("Templates"), token).GetRunResult();
        if (result.Diagnostics.FirstOrDefault(diagnostic => diagnostic.Severity == DiagnosticSeverity.Error) is Diagnostic error)
            throw new InvalidDataException($"Invalid Razor syntax in '{targetPath}': {error.GetMessage()}");
        // Razor can emit the component's declarations and its render body as separate partial classes.
        // Keep both in one document so their line mappings share the original template path.
        var parts = result.GeneratedTrees.Select(tree => tree.GetText(token).ToString());
        return SourceText.From(string.Join("\n", parts), Encoding.UTF8);
    }

    /// <summary>The Razor SDK passes the project-relative path as UTF-8 encoded in base64.</summary>
    private sealed class TemplateSettings(string targetPath, string rootNamespace) : AnalyzerConfigOptionsProvider
    {
        public override AnalyzerConfigOptions GlobalOptions { get; } = new Settings(targetPath, rootNamespace);
        public override AnalyzerConfigOptions GetOptions(SyntaxTree tree) => GlobalOptions;
        public override AnalyzerConfigOptions GetOptions(AdditionalText textFile) => GlobalOptions;
    }

    private sealed class Settings(string targetPath, string rootNamespace) : AnalyzerConfigOptions
    {
        public override bool TryGetValue(string key, [NotNullWhen(true)] out string? value)
        {
            value = key switch
            {
                "build_metadata.AdditionalFiles.TargetPath" => Convert.ToBase64String(Encoding.UTF8.GetBytes(targetPath)),
                "build_property.RootNamespace" => rootNamespace,
                "build_property.RazorLangVersion" => "Latest",
                "build_property.RazorConfiguration" => "Default",
                _ => null,
            };
            return value is not null;
        }
    }
}
