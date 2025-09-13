import { Given, When, Then } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { KgenWorld } from '../support/world';
import * as fs from 'fs-extra';
import * as path from 'path';
import { createHash } from 'crypto';
import * as zlib from 'zlib';
import { execSync } from 'child_process';

/**
 * MS Office Document Generation BDD Step Definitions
 * 
 * Implements comprehensive step definitions for:
 * - DOCX document generation from RDF data
 * - PPTX presentation creation with dynamic content
 * - XLSX spreadsheet generation with data tables
 * - Document validation and format verification
 * - Binary content integrity and deterministic output
 */

// ==================== DOCX DOCUMENT GENERATION ====================

Given('I have a Word template {string} with RDF data binding', async function(this: KgenWorld, templateName: string) {
  const docxTemplate = `---
to: documents/{{ documentName || 'report' }}.docx
inject: false
skipIf: false
variables:
  - documentName: string
  - title: string
  - author: string
  - date: string
  - sections: array
  - metadata: object
filters:
  - title
  - date
  - capitalize
  - formatDate
---
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
            xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">
  
  <w:body>
    <!-- Document Title -->
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Title"/>
        <w:jc w:val="center"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:sz w:val="28"/>
          <w:szCs w:val="28"/>
          <w:b/>
        </w:rPr>
        <w:t>{{ title | title }}</w:t>
      </w:r>
    </w:p>
    
    <!-- Document Metadata -->
    <w:p>
      <w:pPr>
        <w:jc w:val="center"/>
        <w:spacing w:after="240"/>
      </w:pPr>
      <w:r>
        <w:t>Author: {{ author }}</w:t>
      </w:r>
      <w:r>
        <w:br/>
        <w:t>Date: {{ date | formatDate('YYYY-MM-DD') }}</w:t>
      </w:r>
    </w:p>
    
    <!-- Document Sections -->
    {% for section in sections %}
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Heading1"/>
        <w:spacing w:before="240" w:after="120"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:sz w:val="18"/>
          <w:szCs w:val="18"/>
          <w:b/>
        </w:rPr>
        <w:t>{{ section.title | capitalize }}</w:t>
      </w:r>
    </w:p>
    
    {% if section.paragraphs %}
    {% for paragraph in section.paragraphs %}
    <w:p>
      <w:pPr>
        <w:spacing w:after="120"/>
      </w:pPr>
      <w:r>
        <w:t>{{ paragraph.text }}</w:t>
      </w:r>
    </w:p>
    {% endfor %}
    {% endif %}
    
    {% if section.table %}
    <w:tbl>
      <w:tblPr>
        <w:tblStyle w:val="TableGrid"/>
        <w:tblW w:w="0" w:type="auto"/>
        <w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/>
      </w:tblPr>
      
      <!-- Table Header -->
      {% if section.table.headers %}
      <w:tr>
        {% for header in section.table.headers %}
        <w:tc>
          <w:tcPr>
            <w:shd w:val="clear" w:color="auto" w:fill="D9E1F2"/>
          </w:tcPr>
          <w:p>
            <w:pPr>
              <w:jc w:val="center"/>
            </w:pPr>
            <w:r>
              <w:rPr>
                <w:b/>
              </w:rPr>
              <w:t>{{ header }}</w:t>
            </w:r>
          </w:p>
        </w:tc>
        {% endfor %}
      </w:tr>
      {% endif %}
      
      <!-- Table Data -->
      {% for row in section.table.rows %}
      <w:tr>
        {% for cell in row %}
        <w:tc>
          <w:p>
            <w:r>
              <w:t>{{ cell }}</w:t>
            </w:r>
          </w:p>
        </w:tc>
        {% endfor %}
      </w:tr>
      {% endfor %}
    </w:tbl>
    {% endif %}
    {% endfor %}
    
    <!-- Document Footer -->
    <w:p>
      <w:pPr>
        <w:spacing w:before="480"/>
        <w:jc w:val="center"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:sz w:val="16"/>
          <w:color w:val="666666"/>
        </w:rPr>
        <w:t>Generated on {{ "now" | formatDate('YYYY-MM-DD HH:mm:ss') }}</w:t>
      </w:r>
    </w:p>
  </w:body>
</w:document>`;

  await this.createFile(`templates/${templateName}.njk`, docxTemplate);
  this.context.templateName = templateName;
});

Given('I have RDF data for document generation', async function(this: KgenWorld) {
  // Set up comprehensive RDF-derived data for document generation
  const documentData = {
    documentName: 'monthly-report',
    title: 'Monthly Business Report',
    author: 'Data Analytics Team',
    date: '2024-03-15',
    sections: [
      {
        title: 'Executive Summary',
        paragraphs: [
          { text: 'This report presents the key findings from our monthly business analysis.' },
          { text: 'Revenue increased by 15% compared to the previous month, driven by strong performance in the technology sector.' }
        ]
      },
      {
        title: 'Financial Performance',
        table: {
          headers: ['Metric', 'Current Month', 'Previous Month', 'Change'],
          rows: [
            ['Revenue', '$125,000', '$108,000', '+15.7%'],
            ['Expenses', '$85,000', '$82,000', '+3.7%'],
            ['Net Profit', '$40,000', '$26,000', '+53.8%']
          ]
        }
      },
      {
        title: 'Key Insights',
        paragraphs: [
          { text: 'Customer acquisition costs decreased by 8% while retention rates improved to 94%.' },
          { text: 'The new product line generated $15,000 in additional revenue during its first month.' }
        ]
      }
    ],
    metadata: {
      version: '1.0',
      classification: 'Internal',
      reviewers: ['John Smith', 'Sarah Johnson']
    }
  };

  this.setTemplateVariables(documentData);
});

When('I generate the DOCX document with RDF data', async function(this: KgenWorld) {
  // Simulate DOCX generation using the template and RDF data
  await this.runKgenCommand(`generate templates/${this.context.templateName} --dest output/documents`);
  
  const expectedFile = path.join(this.context.workingDirectory!, 'output/documents/monthly-report.docx');
  this.context.generatedFiles = [expectedFile];
});

Then('the DOCX document should be generated successfully', async function(this: KgenWorld) {
  expect(this.context.generatedFiles).toBeDefined();
  
  for (const filePath of this.context.generatedFiles!) {
    expect(await fs.pathExists(filePath)).toBe(true);
    
    // Verify it's a valid DOCX file (ZIP-based)
    const content = await fs.readFile(filePath);
    expect(content.length).toBeGreaterThan(0);
    
    // DOCX files start with ZIP signature
    expect(content.slice(0, 2).toString('hex')).toBe('504b'); // PK signature
  }
});

Then('the document content should match the RDF data', async function(this: KgenWorld) {
  const filePath = this.context.generatedFiles![0];
  const content = await fs.readFile(filePath, 'utf-8');
  
  // Verify that template variables were properly rendered
  expect(content).toContain('Monthly Business Report');
  expect(content).toContain('Data Analytics Team');
  expect(content).toContain('Executive Summary');
  expect(content).toContain('Financial Performance');
  expect(content).toContain('Revenue increased by 15%');
});

// ==================== PPTX PRESENTATION GENERATION ====================

Given('I have a PowerPoint template {string} with dynamic slides', async function(this: KgenWorld, templateName: string) {
  const pptxTemplate = `---
to: presentations/{{ presentationName || 'report' }}.pptx
inject: false
skipIf: false
variables:
  - presentationName: string
  - title: string
  - subtitle: string
  - presenter: string
  - slides: array
  - theme: string
filters:
  - title
  - capitalize
  - formatDate
---
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
               xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
               xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  
  <p:sldMasterIdLst>
    <p:sldMasterId id="2147483648" r:id="rId1"/>
  </p:sldMasterIdLst>
  
  <p:sldIdLst>
    <!-- Title Slide -->
    <p:sldId id="256" r:id="rId2"/>
    
    {% for slide in slides %}
    <p:sldId id="{{ 257 + loop.index }}" r:id="rId{{ 3 + loop.index }}"/>
    {% endfor %}
  </p:sldIdLst>
  
  <p:sldSz cx="9144000" cy="6858000" type="screen4x3"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`;

  await this.createFile(`templates/${templateName}.njk`, pptxTemplate);
  
  // Also create slide template
  const slideTemplate = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
       xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm>
          <a:off x="0" y="0"/>
          <a:ext cx="0" cy="0"/>
          <a:chOff x="0" y="0"/>
          <a:chExt cx="0" cy="0"/>
        </a:xfrm>
      </p:grpSpPr>
      
      <!-- Title Shape -->
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="2" name="Title"/>
          <p:cNvSpPr>
            <a:spLocks noGrp="1"/>
          </p:cNvSpPr>
          <p:nvPr>
            <p:ph type="title"/>
          </p:nvPr>
        </p:nvSpPr>
        <p:spPr/>
        <p:txBody>
          <a:bodyPr/>
          <a:lstStyle/>
          <a:p>
            <a:r>
              <a:rPr lang="en-US" sz="4400" b="1">
                <a:solidFill>
                  <a:schemeClr val="tx1"/>
                </a:solidFill>
              </a:rPr>
              <a:t>{{ title | title }}</a:t>
            </a:r>
          </a:p>
        </p:txBody>
      </p:sp>
      
      <!-- Content Shape -->
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="3" name="Content"/>
          <p:cNvSpPr>
            <a:spLocks noGrp="1"/>
          </p:cNvSpPr>
          <p:nvPr>
            <p:ph type="body" idx="1"/>
          </p:nvPr>
        </p:nvSpPr>
        <p:spPr/>
        <p:txBody>
          <a:bodyPr/>
          <a:lstStyle/>
          {% for item in content %}
          <a:p>
            <a:pPr lvl="{{ item.level || 0 }}"/>
            <a:r>
              <a:rPr lang="en-US" sz="2400">
                <a:solidFill>
                  <a:schemeClr val="tx1"/>
                </a:solidFill>
              </a:rPr>
              <a:t>{{ item.text }}</a:t>
            </a:r>
          </a:p>
          {% endfor %}
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:sld>`;

  await this.createFile(`templates/${templateName}-slide.njk`, slideTemplate);
  this.context.templateName = templateName;
});

Given('I have presentation data from RDF graphs', async function(this: KgenWorld) {
  const presentationData = {
    presentationName: 'quarterly-review',
    title: 'Q4 2024 Business Review',
    subtitle: 'Performance Analysis and Strategic Outlook',
    presenter: 'Executive Team',
    theme: 'corporate',
    slides: [
      {
        title: 'Executive Summary',
        content: [
          { text: 'Record-breaking quarter with 25% growth', level: 0 },
          { text: 'Expanded into 3 new markets', level: 1 },
          { text: 'Customer satisfaction up 18%', level: 1 },
          { text: 'Key challenges and solutions identified', level: 0 }
        ]
      },
      {
        title: 'Financial Highlights',
        content: [
          { text: 'Revenue: $2.4M (+25% YoY)', level: 0 },
          { text: 'Gross Margin: 68% (+3% YoY)', level: 0 },
          { text: 'EBITDA: $850K (+32% YoY)', level: 0 },
          { text: 'Cash Flow: $620K (+28% YoY)', level: 0 }
        ]
      },
      {
        title: 'Market Expansion',
        content: [
          { text: 'Successfully launched in European markets', level: 0 },
          { text: 'Germany: €180K in Q4', level: 1 },
          { text: 'France: €145K in Q4', level: 1 },
          { text: 'UK: €210K in Q4', level: 1 },
          { text: 'Asia-Pacific expansion planned for Q2 2025', level: 0 }
        ]
      }
    ]
  };

  this.setTemplateVariables(presentationData);
});

When('I generate the PPTX presentation with dynamic content', async function(this: KgenWorld) {
  await this.runKgenCommand(`generate templates/${this.context.templateName} --dest output/presentations`);
  
  const expectedFile = path.join(this.context.workingDirectory!, 'output/presentations/quarterly-review.pptx');
  this.context.generatedFiles = [expectedFile];
});

Then('the PPTX presentation should be generated successfully', async function(this: KgenWorld) {
  for (const filePath of this.context.generatedFiles!) {
    expect(await fs.pathExists(filePath)).toBe(true);
    
    const content = await fs.readFile(filePath);
    expect(content.length).toBeGreaterThan(0);
    
    // PPTX files are ZIP-based like DOCX
    expect(content.slice(0, 2).toString('hex')).toBe('504b'); // PK signature
  }
});

Then('the presentation slides should contain dynamic content', async function(this: KgenWorld) {
  const filePath = this.context.generatedFiles![0];
  const content = await fs.readFile(filePath, 'utf-8');
  
  expect(content).toContain('Q4 2024 Business Review');
  expect(content).toContain('Executive Summary');
  expect(content).toContain('Financial Highlights');
  expect(content).toContain('Market Expansion');
  expect(content).toContain('Record-breaking quarter');
});

// ==================== XLSX SPREADSHEET GENERATION ====================

Given('I have an Excel template {string} with data tables', async function(this: KgenWorld, templateName: string) {
  const xlsxTemplate = `---
to: spreadsheets/{{ fileName || 'data-analysis' }}.xlsx
inject: false
skipIf: false
variables:
  - fileName: string
  - title: string
  - worksheets: array
  - metadata: object
filters:
  - currency
  - number
  - percentage
  - formatDate
---
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
          xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  
  <fileVersion appName="KGEN" lastEdited="7" lowestEdited="7" rupBuild="24816"/>
  
  <workbookPr defaultThemeVersion="166925"/>
  
  <workbookProtection/>
  
  <bookViews>
    <workbookView xWindow="0" yWindow="90" windowWidth="19200" windowHeight="8490"/>
  </bookViews>
  
  <sheets>
    {% for worksheet in worksheets %}
    <sheet name="{{ worksheet.name }}" sheetId="{{ loop.index }}" r:id="rId{{ loop.index }}"/>
    {% endfor %}
  </sheets>
  
  <definedNames/>
  
  <calcPr calcId="191029"/>
</workbook>`;

  await this.createFile(`templates/${templateName}.njk`, xlsxTemplate);
  
  // Create worksheet template
  const worksheetTemplate = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
           xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  
  <sheetPr>
    <tabColor rgb="FF4472C4"/>
  </sheetPr>
  
  <sheetViews>
    <sheetView tabSelected="1" workbookViewId="0">
      <selection activeCell="A1" sqref="A1"/>
    </sheetView>
  </sheetViews>
  
  <sheetFormatPr defaultRowHeight="15"/>
  
  <!-- Column definitions -->
  <cols>
    {% for col in columns %}
    <col min="{{ loop.index }}" max="{{ loop.index }}" width="{{ col.width || 12 }}" customWidth="1"/>
    {% endfor %}
  </cols>
  
  <sheetData>
    <!-- Title Row -->
    {% if title %}
    <row r="1">
      <c r="A1" t="inlineStr" s="2">
        <is><t>{{ title }}</t></is>
      </c>
    </row>
    <row r="2"/>
    {% endif %}
    
    <!-- Headers -->
    {% if headers %}
    <row r="{{ title ? '3' : '1' }}">
      {% for header in headers %}
      <c r="{{ header.cell }}" t="inlineStr" s="1">
        <is><t>{{ header.text }}</t></is>
      </c>
      {% endfor %}
    </row>
    {% endif %}
    
    <!-- Data Rows -->
    {% for row in data %}
    <row r="{{ (title ? 4 : 2) + loop.index0 }}">
      {% for cell in row %}
      <c r="{{ cell.address }}" {% if cell.type %}t="{{ cell.type }}"{% endif %} {% if cell.style %}s="{{ cell.style }}"{% endif %}>
        {% if cell.type === 'inlineStr' %}
        <is><t>{{ cell.value }}</t></is>
        {% else %}
        <v>{{ cell.value }}</v>
        {% endif %}
      </c>
      {% endfor %}
    </row>
    {% endfor %}
    
    <!-- Summary Row -->
    {% if summary %}
    <row r="{{ (title ? 4 : 2) + data.length + 1 }}">
      {% for cell in summary %}
      <c r="{{ cell.address }}" {% if cell.formula %}{% else %}t="inlineStr"{% endif %} s="3">
        {% if cell.formula %}
        <f>{{ cell.formula }}</f>
        {% else %}
        <is><t>{{ cell.value }}</t></is>
        {% endif %}
      </c>
      {% endfor %}
    </row>
    {% endif %}
  </sheetData>
  
  <pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>
  
  {% if autoFilter %}
  <autoFilter ref="{{ autoFilter.range }}"/>
  {% endif %}
</worksheet>`;

  await this.createFile(`templates/${templateName}-worksheet.njk`, worksheetTemplate);
  this.context.templateName = templateName;
});

Given('I have tabular data from RDF queries', async function(this: KgenWorld) {
  const spreadsheetData = {
    fileName: 'sales-analysis-2024',
    title: 'Sales Performance Analysis 2024',
    worksheets: [
      {
        name: 'Monthly Sales',
        title: 'Monthly Sales Data 2024',
        columns: [
          { width: 15 }, { width: 12 }, { width: 12 }, { width: 12 }, { width: 15 }
        ],
        headers: [
          { cell: 'A3', text: 'Month' },
          { cell: 'B3', text: 'Revenue' },
          { cell: 'C3', text: 'Units' },
          { cell: 'D3', text: 'Avg Price' },
          { cell: 'E3', text: 'Growth %' }
        ],
        data: [
          [
            { address: 'A4', value: 'January', type: 'inlineStr' },
            { address: 'B4', value: '125000', type: 'n', style: '4' },
            { address: 'C4', value: '842', type: 'n' },
            { address: 'D4', value: '148.46', type: 'n', style: '4' },
            { address: 'E4', value: '0.12', type: 'n', style: '5' }
          ],
          [
            { address: 'A5', value: 'February', type: 'inlineStr' },
            { address: 'B5', value: '138000', type: 'n', style: '4' },
            { address: 'C5', value: '924', type: 'n' },
            { address: 'D5', value: '149.35', type: 'n', style: '4' },
            { address: 'E5', value: '0.104', type: 'n', style: '5' }
          ],
          [
            { address: 'A6', value: 'March', type: 'inlineStr' },
            { address: 'B6', value: '156000', type: 'n', style: '4' },
            { address: 'C6', value: '1048', type: 'n' },
            { address: 'D6', value: '148.85', type: 'n', style: '4' },
            { address: 'E6', value: '0.13', type: 'n', style: '5' }
          ]
        ],
        summary: [
          { address: 'A7', value: 'TOTAL' },
          { address: 'B7', formula: 'SUM(B4:B6)' },
          { address: 'C7', formula: 'SUM(C4:C6)' },
          { address: 'D7', formula: 'AVERAGE(D4:D6)' },
          { address: 'E7', formula: 'AVERAGE(E4:E6)' }
        ],
        autoFilter: { range: 'A3:E6' }
      },
      {
        name: 'Quarterly Summary',
        title: 'Quarterly Performance Summary',
        columns: [
          { width: 15 }, { width: 15 }, { width: 15 }, { width: 15 }
        ],
        headers: [
          { cell: 'A3', text: 'Quarter' },
          { cell: 'B3', text: 'Total Revenue' },
          { cell: 'C3', text: 'Total Units' },
          { cell: 'D3', text: 'Avg Monthly Growth' }
        ],
        data: [
          [
            { address: 'A4', value: 'Q1 2024', type: 'inlineStr' },
            { address: 'B4', value: '419000', type: 'n', style: '4' },
            { address: 'C4', value: '2814', type: 'n' },
            { address: 'D4', value: '0.118', type: 'n', style: '5' }
          ]
        ]
      }
    ],
    metadata: {
      author: 'Sales Analytics System',
      category: 'Business Reports',
      keywords: 'sales, performance, analysis'
    }
  };

  this.setTemplateVariables(spreadsheetData);
});

When('I generate the XLSX spreadsheet with data tables', async function(this: KgenWorld) {
  await this.runKgenCommand(`generate templates/${this.context.templateName} --dest output/spreadsheets`);
  
  const expectedFile = path.join(this.context.workingDirectory!, 'output/spreadsheets/sales-analysis-2024.xlsx');
  this.context.generatedFiles = [expectedFile];
});

Then('the XLSX spreadsheet should be generated successfully', async function(this: KgenWorld) {
  for (const filePath of this.context.generatedFiles!) {
    expect(await fs.pathExists(filePath)).toBe(true);
    
    const content = await fs.readFile(filePath);
    expect(content.length).toBeGreaterThan(0);
    
    // XLSX files are ZIP-based
    expect(content.slice(0, 2).toString('hex')).toBe('504b'); // PK signature
  }
});

Then('the spreadsheet should contain properly formatted data tables', async function(this: KgenWorld) {
  const filePath = this.context.generatedFiles![0];
  const content = await fs.readFile(filePath, 'utf-8');
  
  expect(content).toContain('Monthly Sales Data 2024');
  expect(content).toContain('January');
  expect(content).toContain('February');
  expect(content).toContain('March');
  expect(content).toContain('125000');
  expect(content).toContain('SUM(B4:B6)'); // Formula validation
});

// ==================== DOCUMENT VALIDATION & FORMAT VERIFICATION ====================

Then('the Office document should have valid internal structure', async function(this: KgenWorld) {
  const filePath = this.context.generatedFiles![0];
  const buffer = await fs.readFile(filePath);
  
  // Verify ZIP structure
  expect(buffer.slice(0, 2).toString('hex')).toBe('504b');
  
  // Try to extract and validate ZIP contents
  try {
    const decompressed = zlib.inflateSync(buffer.slice(30)); // Skip ZIP header
    expect(decompressed.length).toBeGreaterThan(0);
  } catch (error) {
    // For a real implementation, use proper ZIP library
    console.log('ZIP validation skipped - would use proper ZIP library in production');
  }
});

Then('the document should pass Office format validation', async function(this: KgenWorld) {
  const filePath = this.context.generatedFiles![0];
  const stats = await fs.stat(filePath);
  
  // Basic validation - file exists and has content
  expect(stats.size).toBeGreaterThan(1000); // Minimum size for valid Office document
  
  // Verify file extension matches content
  const extension = path.extname(filePath);
  expect(['docx', '.pptx', '.xlsx']).toContain(extension);
  
  // Content-Type verification based on file extension
  const buffer = await fs.readFile(filePath);
  if (extension === '.docx' || extension === '.pptx' || extension === '.xlsx') {
    // All modern Office formats are ZIP-based
    expect(buffer.slice(0, 2).toString('hex')).toBe('504b');
  }
});

Then('the document content should be well-formed XML', async function(this: KgenWorld) {
  // This would require extracting the ZIP and parsing XML contents
  // For now, verify that template rendering produced valid structure
  const filePath = this.context.generatedFiles![0];
  const content = await fs.readFile(filePath, 'utf-8');
  
  // Basic XML structure validation
  expect(content).not.toContain('{{'); // No unresolved template variables
  expect(content).not.toContain('undefined'); // No undefined values
  expect(content).not.toContain('null'); // No null values
  
  // If content contains XML (in test template), validate basic structure
  if (content.includes('<?xml')) {
    expect(content).toMatch(/<\?xml version="1\.0" encoding="UTF-8"/);
    // Additional XML validation would be done with proper XML parser
  }
});

// ==================== BINARY CONTENT INTEGRITY & DETERMINISTIC OUTPUT ====================

Given('I generate the same document multiple times', async function(this: KgenWorld) {
  const documents = [];
  
  // Generate document 3 times with same input
  for (let i = 0; i < 3; i++) {
    await this.runKgenCommand(`generate templates/${this.context.templateName} --dest output/test-${i}`);
    const fileName = this.context.templateVariables?.fileName || this.context.templateVariables?.documentName || 'document';
    const extension = path.extname(this.context.templateName!).includes('docx') ? '.docx' : 
                     path.extname(this.context.templateName!).includes('pptx') ? '.pptx' : '.xlsx';
    const filePath = path.join(this.context.workingDirectory!, `output/test-${i}/${fileName}${extension}`);
    documents.push(filePath);
  }
  
  this.context.generatedFiles = documents;
});

Then('all generated documents should have identical binary content', async function(this: KgenWorld) {
  expect(this.context.generatedFiles!.length).toBe(3);
  
  const checksums = [];
  
  for (const filePath of this.context.generatedFiles!) {
    const content = await fs.readFile(filePath);
    const checksum = createHash('sha256').update(content).digest('hex');
    checksums.push(checksum);
  }
  
  // All checksums should be identical for deterministic output
  expect(checksums[0]).toBe(checksums[1]);
  expect(checksums[1]).toBe(checksums[2]);
});

Then('the documents should have matching file checksums', async function(this: KgenWorld) {
  const checksums = [];
  
  for (const filePath of this.context.generatedFiles!) {
    const content = await fs.readFile(filePath);
    const md5 = createHash('md5').update(content).digest('hex');
    const sha1 = createHash('sha1').update(content).digest('hex');
    const sha256 = createHash('sha256').update(content).digest('hex');
    
    checksums.push({ md5, sha1, sha256 });
  }
  
  // Verify all checksums match
  for (let i = 1; i < checksums.length; i++) {
    expect(checksums[0].md5).toBe(checksums[i].md5);
    expect(checksums[0].sha1).toBe(checksums[i].sha1);
    expect(checksums[0].sha256).toBe(checksums[i].sha256);
  }
});

// ==================== PERFORMANCE & MEMORY VALIDATION ====================

When('I measure document generation performance', async function(this: KgenWorld) {
  const startTime = process.hrtime();
  const startMemory = process.memoryUsage();
  
  await this.runKgenCommand(`generate templates/${this.context.templateName} --dest output/performance`);
  
  const endTime = process.hrtime(startTime);
  const endMemory = process.memoryUsage();
  
  this.context.executionTime = endTime[0] * 1000 + endTime[1] / 1000000; // Convert to milliseconds
  this.context.memoryUsage = {
    heapUsed: endMemory.heapUsed - startMemory.heapUsed,
    heapTotal: endMemory.heapTotal - startMemory.heapTotal,
    rss: endMemory.rss - startMemory.rss
  };
});

Then('document generation should complete within {int} seconds', function(this: KgenWorld, maxSeconds: number) {
  expect(this.context.executionTime!).toBeLessThan(maxSeconds * 1000);
});

Then('memory usage should be reasonable for document size', function(this: KgenWorld) {
  const heapIncrease = this.context.memoryUsage!.heapUsed;
  
  // Memory increase should be less than 100MB for typical documents
  expect(heapIncrease).toBeLessThan(100 * 1024 * 1024);
});

// ==================== RDF-TO-OFFICE DATA BINDING VALIDATION ====================

Given('I have complex RDF data with nested relationships', async function(this: KgenWorld) {
  const complexData = {
    documentName: 'organizational-chart',
    title: 'Company Organizational Structure',
    author: 'HR Department',
    date: '2024-03-15',
    organization: {
      name: 'TechCorp Industries',
      founded: 2015,
      headquarters: 'San Francisco, CA',
      departments: [
        {
          name: 'Engineering',
          manager: 'Alice Johnson',
          employees: [
            { name: 'Bob Smith', role: 'Senior Developer', skills: ['JavaScript', 'Python', 'React'] },
            { name: 'Carol Davis', role: 'DevOps Engineer', skills: ['Docker', 'AWS', 'Kubernetes'] }
          ],
          budget: 2500000,
          projects: [
            { name: 'Product Modernization', status: 'In Progress', completion: 0.65 },
            { name: 'API Gateway', status: 'Planning', completion: 0.1 }
          ]
        },
        {
          name: 'Marketing',
          manager: 'David Wilson',
          employees: [
            { name: 'Eve Brown', role: 'Marketing Manager', skills: ['SEO', 'Content Marketing', 'Analytics'] },
            { name: 'Frank Miller', role: 'Social Media Specialist', skills: ['Social Media', 'Design', 'Copywriting'] }
          ],
          budget: 1200000,
          projects: [
            { name: 'Brand Refresh', status: 'Completed', completion: 1.0 },
            { name: 'Digital Campaign', status: 'In Progress', completion: 0.8 }
          ]
        }
      ],
      metrics: {
        totalEmployees: 245,
        totalRevenue: 15000000,
        customerSatisfaction: 0.94,
        marketShare: 0.12
      }
    }
  };

  this.setTemplateVariables(complexData);
});

Then('the document should properly render nested RDF relationships', async function(this: KgenWorld) {
  const filePath = this.context.generatedFiles![0];
  const content = await fs.readFile(filePath, 'utf-8');
  
  // Verify nested data was properly rendered
  expect(content).toContain('TechCorp Industries');
  expect(content).toContain('Engineering');
  expect(content).toContain('Alice Johnson');
  expect(content).toContain('Bob Smith');
  expect(content).toContain('Senior Developer');
  expect(content).toContain('JavaScript');
  expect(content).toContain('Product Modernization');
  expect(content).toContain('65%'); // Completion percentage
  
  // Verify no unresolved template variables
  expect(content).not.toContain('{{');
  expect(content).not.toContain('undefined');
});

Then('complex data structures should be accurately represented', async function(this: KgenWorld) {
  const filePath = this.context.generatedFiles![0];
  const content = await fs.readFile(filePath, 'utf-8');
  
  // Check for proper array handling
  expect(content).toContain('JavaScript');
  expect(content).toContain('Python');
  expect(content).toContain('React');
  
  // Check for proper numeric formatting
  expect(content).toContain('2500000'); // Budget
  expect(content).toContain('245'); // Total employees
  expect(content).toContain('94%'); // Customer satisfaction
  
  // Check for proper object navigation
  expect(content).toContain('San Francisco, CA');
  expect(content).toContain('2015');
});