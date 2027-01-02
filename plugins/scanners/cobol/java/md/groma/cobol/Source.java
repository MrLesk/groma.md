package md.groma.cobol;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.antlr.v4.runtime.CharStreams;
import org.antlr.v4.runtime.CommonTokenStream;
import org.antlr.v4.runtime.ParserRuleContext;
import org.eclipse.lsp.cobol.core.CobolPreprocessor;
import org.eclipse.lsp.cobol.core.CobolPreprocessorLexer;
import org.eclipse.lsp.cobol.common.model.Locality;
import org.eclipse.lsp.cobol.common.model.tree.ProgramIdNode;
import org.eclipse.lsp4j.Position;

/** Converts parser locations to the original UTF-16 source, never to expanded COPY text. */
record Source(String file, String text, String parserText, List<Integer> originalLines) {
    private static final Pattern SAME_LINE = Pattern.compile("(?i)\\b(COPY|INCLUDE)\\b.*\\b(COPY|INCLUDE)\\b");

    /**
     * Eclipse expands the first copybook before it looks up the next directive's column.
     * Give each one a separate line in the parser input. Padding preserves its column,
     * so only line numbers need translating back to the file.
     */
    static Source read(String file, String text) {
        if (!SAME_LINE.matcher(text).find()) return new Source(file, text, text, List.of());
        String[] lines = text.split("\n", -1);
        var breaks = copybookBreaks(lines);
        var input = new ArrayList<String>();
        var original = new ArrayList<Integer>();
        for (int line = 0; line < lines.length; line++) {
            String physical = lines[line];
            int start = 0;
            for (int column : breaks.getOrDefault(line, List.of())) {
                input.add(" ".repeat(start) + physical.substring(start, column));
                original.add(line);
                start = column;
            }
            input.add(" ".repeat(start) + physical.substring(start));
            original.add(line);
        }
        return new Source(file, text, String.join("\n", input), original);
    }

    /** The engine's grammar distinguishes copybook directives from literals, comments and replacement text. */
    private static Map<Integer, List<Integer>> copybookBreaks(String[] lines) {
        var code = new StringBuilder();
        for (String line : lines) {
            if (line.length() >= 8 && "*/".indexOf(line.charAt(6)) < 0) {
                code.append(line, 7, Math.min(72, line.length()));
            }
            code.append('\n');
        }
        var lexer = new CobolPreprocessorLexer(CharStreams.fromString(code.toString()));
        lexer.removeErrorListeners();
        var parser = new CobolPreprocessor(new CommonTokenStream(lexer));
        parser.removeErrorListeners();
        var breaks = new HashMap<Integer, List<Integer>>();
        int previous = -1;
        for (var child : parser.startRule().children) {
            if (!(child instanceof CobolPreprocessor.CopyStatementContext
                || child instanceof CobolPreprocessor.IncludeStatementContext
                || child instanceof CobolPreprocessor.PlusplusIncludeStatementContext)) continue;
            var token = ((ParserRuleContext) child).getStart();
            int line = token.getLine() - 1;
            if (line == previous) {
                int column = lines[line].offsetByCodePoints(7, token.getCharPositionInLine());
                breaks.computeIfAbsent(line, ignored -> new ArrayList<>()).add(column);
            }
            previous = line;
        }
        return breaks;
    }

    int originalLine(int parserLine) {
        return originalLines.isEmpty() ? parserLine : originalLines.get(parserLine);
    }

    int offset(Position position) {
        int offset = 0;
        for (int line = 0; line < originalLine(position.getLine()); line++) offset = text.indexOf('\n', offset) + 1;
        return offset + position.getCharacter();
    }

    String text(Locality locality) {
        return text.substring(offset(locality.getRange().getStart()), offset(locality.getRange().getEnd()));
    }

    record Name(String value, int line, int position) {}

    Name programName(ProgramIdNode declaration) {
        var range = declaration.getLocality().getRange();
        String[] lines = parserText.split("\n", -1);
        boolean keyword = false;
        // The parser has already recognized the declaration. Locate its name inside that exact range.
        var tokens = Pattern.compile("[A-Za-z0-9_-]+|\"[^\"]*\"|'[^']*'");
        for (int line = range.getStart().getLine(); line <= range.getEnd().getLine(); line++) {
            String physical = lines[line];
            // Fixed format: column 7 marks a comment with * or /, and program text is columns 8 to 72.
            // A comment, or a line that ends before column 8, holds no part of the declaration.
            if (physical.length() < 8 || "*/".indexOf(physical.charAt(6)) >= 0) continue;
            int start = line == range.getStart().getLine() ? range.getStart().getCharacter() : 7;
            int end = line == range.getEnd().getLine() ? range.getEnd().getCharacter() : Math.min(72, physical.length());
            var matcher = tokens.matcher(physical.substring(start, end));
            while (matcher.find()) {
                if (keyword) {
                    String token = matcher.group();
                    String value = unquote(token);
                    if (value == null) value = token.toUpperCase(java.util.Locale.ROOT);
                    return new Name(value, originalLine(line) + 1, offset(new Position(line, start + matcher.start())));
                }
                keyword = matcher.group().equalsIgnoreCase("PROGRAM-ID");
            }
        }
        throw new IllegalArgumentException(file + ": Cannot locate PROGRAM-ID name in original source");
    }

    static String unquote(String token) {
        if (token.length() < 2 || "\"'".indexOf(token.charAt(0)) < 0 || token.charAt(token.length() - 1) != token.charAt(0)) return null;
        String quote = token.substring(0, 1);
        return token.substring(1, token.length() - 1).replace(quote + quote, quote);
    }
}
