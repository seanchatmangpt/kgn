# Mini-Engine Multi-Format Output System

## Overview

The Mini-Engine now supports **7 different output formats** from a single template, making it a universal reporting solution for any use case.

## Supported Formats

| Format | Extension | Use Case | Command |
|--------|-----------|----------|---------|
| **Markdown** | `.md` | Documentation, README files | `-f md` |
| **LaTeX** | `.tex` | Academic papers, publications | `-f latex` |
| **Word** | `.doc` | Business reports, documents | `-f docx` |
| **Excel** | `.xlsx` | Data analysis, dashboards | `-f xlsx` |
| **PowerPoint** | `.html` | Presentations, slides | `-f pptx` |
| **HTML** | `.html` | Web publishing, emails | `-f html` |
| **Console** | - | Terminal output, CI/CD | (default) |

## Installation

```bash
# Install dependencies
pnpm install

# Or with npm
npm install
```

## Usage

### Basic Command Structure

```bash
node src/cli-multiformat.js <template.md> -f <format> -o <output>
```

### Examples

#### 1. Generate Markdown Report
```bash
# To console
node src/cli-multiformat.js template.md

# To file
node src/cli-multiformat.js template.md -f md -o report.md
```

#### 2. Generate LaTeX Document
```bash
node src/cli-multiformat.js template.md -f latex -o paper.tex

# Then compile to PDF
pdflatex paper.tex
```

#### 3. Generate Word Document
```bash
node src/cli-multiformat.js template.md -f docx -o report.doc
# Opens in Word and can be saved as .docx
```

#### 4. Generate Excel Spreadsheet
```bash
node src/cli-multiformat.js template.md -f xlsx -o analysis.xlsx
```

#### 5. Generate PowerPoint Presentation
```bash
node src/cli-multiformat.js template.md -f pptx -o slides.html
# Open in browser or import to PowerPoint
```

#### 6. Generate HTML Report
```bash
node src/cli-multiformat.js template.md -f html -o report.html
```

### Auto-Format Detection

The CLI automatically detects the format from the output file extension:

```bash
# These commands auto-detect the format
node src/cli-multiformat.js template.md -o report.tex   # LaTeX
node src/cli-multiformat.js template.md -o report.xlsx  # Excel
node src/cli-multiformat.js template.md -o report.html  # HTML
```

## Template Structure

Templates use YAML frontmatter for configuration and Nunjucks for rendering:

```markdown
---
apiVersion: kgen.frontmatter/v1
kind: Report
title: My Report
csvPath: ./data.csv
baseIRI: https://example.org/
queryName: analysis
query: |
  PREFIX : <https://example.org/>
  SELECT ?metric ?value
  WHERE {
    ?s :hasMetric ?metric ;
       :hasValue ?value .
  }
---

# {{ title }}

{% set results = queries.analysis %}

## Results

{% for row in results %}
- **{{ row.metric }}**: {{ row.value }}
{% endfor %}
```

## Features by Format

### Excel Features
- Multiple worksheets per query
- Conditional formatting with data bars
- Number formatting (currency, percentages)
- Auto-filters on all columns
- Frozen header rows
- Summary metadata sheet

### LaTeX Features
- Academic paper structure
- Proper escaping of special characters
- Professional tables with booktabs
- Cross-references support
- BibTeX compatibility

### Word Features
- Word-compatible HTML format
- Styled headings and paragraphs
- Tables with borders
- Professional formatting
- Easy conversion to native .docx

### PowerPoint Features
- Title and content slides
- Data tables and statistics
- Summary analytics
- Professional slide design
- Import-ready HTML format

### HTML Features
- Responsive design
- Styled tables and headers
- Syntax highlighting for code
- Print-friendly CSS
- Mobile-friendly layout

## Testing

Run the comprehensive test suite:

```bash
npm test -- output-formats.test.js
```

## Real-World Examples

The system includes examples for multiple domains:

- **Finance**: Financial reports with P&L statements
- **Movies**: Movie database queries and analytics
- **E-commerce**: Sales and inventory analysis
- **Research**: Scientific experiment data
- **IoT**: Sensor data monitoring
- **Education**: Student performance analytics
- **Supply Chain**: Logistics and inventory tracking

## Architecture

```
Template (Markdown + Frontmatter)
    ↓
Mini-Engine (RDF + SPARQL)
    ↓
Nunjucks Rendering
    ↓
Format Converter
    ↓
Output File (.md/.tex/.doc/.xlsx/.html)
```

## Performance

- Handles large datasets efficiently
- Streaming support for big files
- Optimized memory usage
- Fast format conversion

## Limitations

- Word output is HTML format (opens in Word, save as .docx)
- PowerPoint output is HTML slides (import to PowerPoint)
- Excel limited to ~1 million rows per sheet
- LaTeX requires separate compilation for PDF

## Future Enhancements

- [ ] Native .docx generation with docx library
- [ ] Native .pptx generation with pptxgen
- [ ] PDF generation directly
- [ ] CSV export option
- [ ] JSON/YAML export
- [ ] Jupyter notebook format

## License

MIT

## Contributing

Contributions welcome! Please test all formats before submitting PRs.

## Support

For issues or questions, please open a GitHub issue.