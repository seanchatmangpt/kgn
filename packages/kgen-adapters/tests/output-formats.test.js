import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const testDir = join(__dirname, 'output-test');
const cliPath = join(__dirname, '..', 'src', 'cli-multiformat.js');

describe('Multi-Format Output Generation', () => {
  // Create test template and data
  const testTemplate = `---
apiVersion: kgen.frontmatter/v1
kind: TestReport
title: Output Format Test
csvPath: ./test-data.csv
baseIRI: https://test.org/
queryName: summary
query: |
  PREFIX : <https://test.org/>
  SELECT (COUNT(?s) AS ?count) (SUM(?val) AS ?total)
  WHERE {
    ?s a :Record ;
       :value ?val .
  }
---

# Test Report

{% set data = queries.summary and queries.summary[0] or {} %}

## Summary

- **Count:** {{ data.count or 0 }}
- **Total:** {{ data.total or 0 }}

### Table Test

| Column A | Column B |
|----------|----------|
| Value 1  | Value 2  |
| Value 3  | Value 4  |
`;

  const testCSV = `Name,Value,Type
Record1,100,TypeA
Record2,200,TypeB
Record3,300,TypeA`;

  beforeAll(async () => {
    // Create test directory
    await mkdir(testDir, { recursive: true });

    // Write test files
    await writeFile(join(testDir, 'template.md'), testTemplate);
    await writeFile(join(testDir, 'test-data.csv'), testCSV);
  });

  afterAll(async () => {
    // Clean up test directory
    await rm(testDir, { recursive: true, force: true });
  });

  describe('Markdown Output', () => {
    it('should generate valid markdown to console', () => {
      const output = execSync(
        `node ${cliPath} ${join(testDir, 'template.md')} -f md`,
        { encoding: 'utf8' }
      );

      expect(output).toContain('# Test Report');
      expect(output).toContain('## Summary');
      expect(output).toContain('| Column A | Column B |');
    });

    it('should save markdown to file', async () => {
      const outputPath = join(testDir, 'output.md');

      execSync(
        `node ${cliPath} ${join(testDir, 'template.md')} -f md -o ${outputPath}`,
        { encoding: 'utf8' }
      );

      const content = await readFile(outputPath, 'utf8');
      expect(content).toContain('# Test Report');
      expect(content).toContain('## Summary');
    });
  });

  describe('LaTeX Output', () => {
    it('should generate valid LaTeX document', async () => {
      const outputPath = join(testDir, 'output.tex');

      execSync(
        `node ${cliPath} ${join(testDir, 'template.md')} -f latex -o ${outputPath}`,
        { encoding: 'utf8' }
      );

      const content = await readFile(outputPath, 'utf8');
      expect(content).toContain('\\documentclass[11pt]{article}');
      expect(content).toContain('\\begin{document}');
      expect(content).toContain('\\section{Test Report}');
      expect(content).toContain('\\subsection{Summary}');
      expect(content).toContain('\\end{document}');
    });

    it('should escape special LaTeX characters', async () => {
      const outputPath = join(testDir, 'output2.tex');

      execSync(
        `node ${cliPath} ${join(testDir, 'template.md')} -f latex -o ${outputPath}`,
        { encoding: 'utf8' }
      );

      const content = await readFile(outputPath, 'utf8');
      // Check that special characters are escaped
      expect(content).not.toContain('$');  // Should be \\$
      expect(content).not.toContain('%');  // Should be \\%
      expect(content).not.toContain('_');  // Should be \\_
    });
  });

  describe('Word Output', () => {
    it('should generate Word-compatible HTML document', async () => {
      const outputPath = join(testDir, 'output.docx');

      execSync(
        `node ${cliPath} ${join(testDir, 'template.md')} -f docx -o ${outputPath}`,
        { encoding: 'utf8' }
      );

      // Word output is actually saved as .doc (HTML format)
      const docPath = outputPath.replace('.docx', '.doc');
      expect(existsSync(docPath)).toBe(true);

      const content = await readFile(docPath, 'utf8');
      expect(content).toContain('<!DOCTYPE html>');
      expect(content).toContain('xmlns:w="urn:schemas-microsoft-com:office:word"');
      expect(content).toContain('<h1>');
      expect(content).toContain('Test Report');
    });
  });

  describe('Excel Output', () => {
    it('should generate valid Excel workbook', async () => {
      const outputPath = join(testDir, 'output.xlsx');

      execSync(
        `node ${cliPath} ${join(testDir, 'template.md')} -f xlsx -o ${outputPath}`,
        { encoding: 'utf8' }
      );

      expect(existsSync(outputPath)).toBe(true);

      // Check file is actually an Excel file (starts with PK for ZIP format)
      const buffer = await readFile(outputPath);
      expect(buffer[0]).toBe(0x50); // P
      expect(buffer[1]).toBe(0x4B); // K
    });
  });

  describe('PowerPoint Output', () => {
    it('should generate PowerPoint-compatible HTML presentation', async () => {
      const outputPath = join(testDir, 'output.pptx');

      execSync(
        `node ${cliPath} ${join(testDir, 'template.md')} -f pptx -o ${outputPath}`,
        { encoding: 'utf8' }
      );

      // PowerPoint output is saved as HTML presentation
      const htmlPath = outputPath.replace('.pptx', '-presentation.html');
      expect(existsSync(htmlPath)).toBe(true);

      const content = await readFile(htmlPath, 'utf8');
      expect(content).toContain('<!DOCTYPE html>');
      expect(content).toContain('class="slide');
      expect(content).toContain('Test Report');
      expect(content).toContain('page-break-after: always');
    });
  });

  describe('HTML Output', () => {
    it('should generate styled HTML document', async () => {
      const outputPath = join(testDir, 'output.html');

      execSync(
        `node ${cliPath} ${join(testDir, 'template.md')} -f html -o ${outputPath}`,
        { encoding: 'utf8' }
      );

      const content = await readFile(outputPath, 'utf8');
      expect(content).toContain('<!DOCTYPE html>');
      expect(content).toContain('<style>');
      expect(content).toContain('<h1>Test Report</h1>');
      expect(content).toContain('<table>');
      expect(content).toContain('Generated by Mini-Engine');
    });
  });

  describe('Format Auto-Detection', () => {
    it('should detect format from file extension', async () => {
      // Test LaTeX auto-detection
      const texPath = join(testDir, 'auto.tex');
      execSync(
        `node ${cliPath} ${join(testDir, 'template.md')} -o ${texPath}`,
        { encoding: 'utf8' }
      );

      const texContent = await readFile(texPath, 'utf8');
      expect(texContent).toContain('\\documentclass');

      // Test Excel auto-detection
      const xlsxPath = join(testDir, 'auto.xlsx');
      execSync(
        `node ${cliPath} ${join(testDir, 'template.md')} -o ${xlsxPath}`,
        { encoding: 'utf8' }
      );

      expect(existsSync(xlsxPath)).toBe(true);

      // Test HTML auto-detection
      const htmlPath = join(testDir, 'auto.html');
      execSync(
        `node ${cliPath} ${join(testDir, 'template.md')} -o ${htmlPath}`,
        { encoding: 'utf8' }
      );

      const htmlContent = await readFile(htmlPath, 'utf8');
      expect(htmlContent).toContain('<!DOCTYPE html>');
    });
  });

  describe('Error Handling', () => {
    it('should handle missing template file', () => {
      expect(() => {
        execSync(
          `node ${cliPath} nonexistent.md -f md`,
          { encoding: 'utf8' }
        );
      }).toThrow();
    });

    it('should handle invalid format', () => {
      const output = execSync(
        `node ${cliPath} ${join(testDir, 'template.md')} -f invalid`,
        { encoding: 'utf8' }
      );

      // Should default to markdown
      expect(output).toContain('# Test Report');
    });
  });
});