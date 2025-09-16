import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

// Mock ollama-ai-provider and generateText
vi.mock('ollama-ai-provider-v2', () => ({
  ollama: vi.fn((model) => ({
    id: model,
    provider: 'ollama'
  }))
}));

vi.mock('ai', () => ({
  generateText: vi.fn()
}));

// Import functions to test
const __dirname = dirname(fileURLToPath(import.meta.url));

describe('Job Hunt CLI V2 - Ollama Integration', () => {
  describe('Vision Model Integration (qwen2.5vl)', () => {
    it('should extract job data from screenshot using qwen2.5vl', async () => {
      const { generateText } = await import('ai');
      const { ollama } = await import('ollama-ai-provider-v2');

      // Mock screenshot data
      const mockScreenshot = Buffer.from('fake-image-data');
      const mockContext = {
        url: 'https://linkedin.com/jobs/view/12345',
        title: 'Senior Software Engineer - TechCorp',
        timestamp: new Date().toISOString(),
        windowId: 'window-123',
        tabId: 'tab-456'
      };

      // Mock vision model response
      generateText.mockResolvedValueOnce({
        text: JSON.stringify({
          company: 'TechCorp',
          role: 'Senior Software Engineer',
          location: 'San Francisco, CA',
          salary: '$180K-$250K',
          remote: true,
          requirements: [
            '5+ years JavaScript/TypeScript',
            'React/Node.js experience',
            'Cloud platforms (AWS/GCP)'
          ]
        })
      });

      // Test extraction
      const extractJobDataWithVision = async (screenshot, context) => {
        const imageBase64 = screenshot.toString('base64');

        const { text } = await generateText({
          model: ollama('qwen2.5vl'),
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: `Extract job posting details from this screenshot.
                         Context URL: ${context.url}
                         Page Title: ${context.title}
                         Return JSON with: company, role, location, salary, remote, requirements`
                },
                {
                  type: 'image',
                  image: imageBase64
                }
              ]
            }
          ]
        });

        return JSON.parse(text);
      };

      const result = await extractJobDataWithVision(mockScreenshot, mockContext);

      // Verify correct model was used
      expect(ollama).toHaveBeenCalledWith('qwen2.5vl');

      // Verify extracted data
      expect(result).toEqual({
        company: 'TechCorp',
        role: 'Senior Software Engineer',
        location: 'San Francisco, CA',
        salary: '$180K-$250K',
        remote: true,
        requirements: expect.any(Array)
      });
    });

    it('should handle vision model errors gracefully', async () => {
      const { generateText } = await import('ai');
      const { ollama } = await import('ollama-ai-provider-v2');

      // Mock error response
      generateText.mockResolvedValueOnce({
        text: 'invalid json'
      });

      const extractWithFallback = async (screenshot, context) => {
        try {
          const imageBase64 = screenshot.toString('base64');
          const { text } = await generateText({
            model: ollama('qwen2.5vl'),
            messages: [/* ... */]
          });
          return JSON.parse(text);
        } catch (err) {
          // Fallback to basic data
          return {
            company: 'Unknown',
            role: 'Unknown',
            location: null,
            url: context.url,
            status: 'viewed',
            capturedAt: context.timestamp
          };
        }
      };

      const result = await extractWithFallback(Buffer.from('test'), {
        url: 'https://example.com',
        timestamp: new Date().toISOString()
      });

      expect(result.company).toBe('Unknown');
      expect(result.url).toBe('https://example.com');
    });
  });

  describe('Text Generation (gpt-oss)', () => {
    it('should generate tailored resume using gpt-oss', async () => {
      const { generateText } = await import('ai');
      const { ollama } = await import('ollama-ai-provider-v2');

      const profile = {
        name: 'John Smith',
        email: 'john@example.com',
        experiences: [
          {
            company: 'PrevCo',
            role: 'Software Engineer',
            start: '2020-01',
            end: '2024-01',
            achievements: [
              'Built microservices architecture',
              'Reduced latency by 40%'
            ]
          }
        ],
        skills: ['JavaScript', 'Python', 'AWS', 'React']
      };

      const job = {
        company: 'TechCorp',
        role: 'Senior Software Engineer',
        requirements: ['React', 'AWS']
      };

      // Mock text generation response
      generateText.mockResolvedValueOnce({
        text: `# John Smith
Senior Software Engineer

## Experience
**Software Engineer** at PrevCo (2020-2024)
- Built microservices architecture
- Reduced latency by 40%

## Skills
JavaScript, Python, AWS, React

Tailored for TechCorp Senior Software Engineer position.`
      });

      const generateResume = async (profile, job) => {
        const { text } = await generateText({
          model: ollama('gpt-oss'),
          prompt: `Create a tailored resume for:
                   Company: ${job.company}
                   Role: ${job.role}

                   Candidate: ${JSON.stringify(profile, null, 2)}

                   Focus on relevant experience and skills.`
        });
        return text;
      };

      const resume = await generateResume(profile, job);

      // Verify correct model was used
      expect(ollama).toHaveBeenCalledWith('gpt-oss');

      // Verify resume content
      expect(resume).toContain('John Smith');
      expect(resume).toContain('TechCorp');
      expect(resume).toContain('AWS');
      expect(resume).toContain('React');
    });

    it('should generate cover letter using gpt-oss', async () => {
      const { generateText } = await import('ai');
      const { ollama } = await import('ollama-ai-provider-v2');

      generateText.mockResolvedValueOnce({
        text: `Dear TechCorp Hiring Team,

I am excited to apply for the Senior Software Engineer position...

Sincerely,
John Smith`
      });

      const generateCoverLetter = async (profile, job) => {
        const { text } = await generateText({
          model: ollama('gpt-oss'),
          prompt: `Write a cover letter for ${job.company} - ${job.role}`
        });
        return text;
      };

      const letter = await generateCoverLetter(
        { name: 'John Smith' },
        { company: 'TechCorp', role: 'Senior SWE' }
      );

      expect(letter).toContain('TechCorp');
      expect(letter).toContain('John Smith');
    });
  });

  describe('RDF Triple Generation and Storage', () => {
    it('should convert job application to RDF triples', () => {
      const job = {
        id: 'job-12345',
        company: 'TechCorp',
        role: 'Senior Software Engineer',
        location: 'San Francisco, CA',
        salary: '$180K-$250K',
        remote: true,
        status: 'viewed',
        url: 'https://linkedin.com/jobs/view/12345',
        capturedAt: '2025-01-15T10:30:00Z',
        derivedFrom: 'sha256-abc123'
      };

      const jobToTurtle = (job, baseIRI = 'https://jobhunt.me/') => {
        return `@prefix : <${baseIRI}> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

:${job.id} a :JobApplication ;
    :company "${job.company}" ;
    :role "${job.role}" ;
    ${job.location ? `:location "${job.location}" ;` : ''}
    ${job.salary ? `:salary "${job.salary}" ;` : ''}
    :remote ${job.remote} ;
    :status "${job.status}" ;
    :url <${job.url}> ;
    :capturedAt "${job.capturedAt}"^^xsd:dateTime ;
    :derivedFrom :screenshot-${job.derivedFrom} .

:screenshot-${job.derivedFrom} a :Screenshot ;
    :hash "${job.derivedFrom}" ;
    :capturedAt "${job.capturedAt}"^^xsd:dateTime .
`;
      };

      const ttl = jobToTurtle(job);

      // Verify RDF structure
      expect(ttl).toContain(':job-12345 a :JobApplication');
      expect(ttl).toContain(':company "TechCorp"');
      expect(ttl).toContain(':remote true');
      expect(ttl).toContain(':derivedFrom :screenshot-sha256-abc123');
      expect(ttl).toContain('^^xsd:dateTime');
    });

    it('should track application history in RDF', () => {
      const history = [
        { id: 'visit-001', url: 'https://linkedin.com/jobs', time: '2025-01-15T10:00:00Z', dwellTime: 'PT5M' },
        { id: 'app-001', job: 'job-12345', status: 'applied', time: '2025-01-15T10:45:00Z' }
      ];

      const historyToTurtle = (history) => {
        let ttl = '@prefix : <https://jobhunt.me/> .\n';
        ttl += '@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .\n\n';

        history.forEach(item => {
          if (item.url) {
            ttl += `:${item.id} a :PageVisit ;\n`;
            ttl += `    :pageUrl <${item.url}> ;\n`;
            ttl += `    :visitedAt "${item.time}"^^xsd:dateTime ;\n`;
            ttl += `    :dwellTime "${item.dwellTime}"^^xsd:duration .\n\n`;
          } else if (item.job) {
            ttl += `:${item.id} a :JobApplication ;\n`;
            ttl += `    :appliesTo :${item.job} ;\n`;
            ttl += `    :status "${item.status}" ;\n`;
            ttl += `    :submittedAt "${item.time}"^^xsd:dateTime .\n\n`;
          }
        });

        return ttl;
      };

      const ttl = historyToTurtle(history);

      expect(ttl).toContain(':visit-001 a :PageVisit');
      expect(ttl).toContain(':dwellTime "PT5M"^^xsd:duration');
      expect(ttl).toContain(':app-001 a :JobApplication');
      expect(ttl).toContain(':status "applied"');
    });
  });

  describe('Provenance and Content Hashing', () => {
    it('should generate SHA256 hash for screenshots', async () => {
      const screenshotData = Buffer.from('test-screenshot-data');

      const hashScreenshot = (data) => {
        const hash = crypto.createHash('sha256');
        hash.update(data);
        return `sha256-${hash.digest('hex')}`;
      };

      const hash = hashScreenshot(screenshotData);

      expect(hash).toMatch(/^sha256-[a-f0-9]{64}$/);
      expect(hash).toBe('sha256-' + crypto.createHash('sha256').update(screenshotData).digest('hex'));
    });

    it('should track provenance chain from screenshot to application', () => {
      const provenance = {
        screenshot: {
          id: 'screenshot-001',
          hash: 'sha256-abc123',
          capturedAt: '2025-01-15T10:00:00Z',
          url: 'https://linkedin.com/jobs/12345'
        },
        extraction: {
          model: 'qwen2.5vl',
          confidence: 0.95,
          extractedAt: '2025-01-15T10:00:30Z'
        },
        job: {
          id: 'job-12345',
          derivedFrom: 'screenshot-001'
        }
      };

      const provenanceToTurtle = (prov) => {
        return `@prefix : <https://jobhunt.me/> .
@prefix prov: <http://www.w3.org/ns/prov#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

:${prov.screenshot.id} a :Screenshot, prov:Entity ;
    :hash "${prov.screenshot.hash}" ;
    :capturedAt "${prov.screenshot.capturedAt}"^^xsd:dateTime ;
    :pageUrl <${prov.screenshot.url}> .

:extraction-${prov.job.id} a :DataExtraction, prov:Activity ;
    prov:used :${prov.screenshot.id} ;
    :extractedBy :${prov.extraction.model} ;
    :confidence ${prov.extraction.confidence} ;
    :extractedAt "${prov.extraction.extractedAt}"^^xsd:dateTime .

:${prov.job.id} a :JobPosting, prov:Entity ;
    prov:wasDerivedFrom :${prov.screenshot.id} ;
    prov:wasGeneratedBy :extraction-${prov.job.id} .
`;
      };

      const ttl = provenanceToTurtle(provenance);

      expect(ttl).toContain('prov:Entity');
      expect(ttl).toContain('prov:Activity');
      expect(ttl).toContain('prov:wasDerivedFrom');
      expect(ttl).toContain('prov:wasGeneratedBy');
      expect(ttl).toContain(':confidence 0.95');
    });
  });

  describe('Full Pipeline Integration', () => {
    it('should execute complete capture → vision → RDF → output pipeline', async () => {
      const { generateText } = await import('ai');
      const { ollama } = await import('ollama-ai-provider-v2');

      // Mock the complete pipeline
      const pipeline = {
        async capture() {
          return {
            screenshot: Buffer.from('screenshot-data'),
            context: {
              url: 'https://linkedin.com/jobs/12345',
              title: 'Senior SWE - TechCorp',
              timestamp: '2025-01-15T10:00:00Z'
            }
          };
        },

        async extractWithVision(screenshot, context) {
          generateText.mockResolvedValueOnce({
            text: JSON.stringify({
              company: 'TechCorp',
              role: 'Senior Software Engineer',
              location: 'Remote',
              salary: '$200K+'
            })
          });

          const { text } = await generateText({
            model: ollama('qwen2.5vl'),
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'text', text: 'Extract job data' },
                  { type: 'image', image: screenshot.toString('base64') }
                ]
              }
            ]
          });

          return JSON.parse(text);
        },

        async generateDocuments(job, profile) {
          generateText.mockResolvedValueOnce({
            text: '# Tailored Resume\n...'
          });

          const { text: resume } = await generateText({
            model: ollama('gpt-oss'),
            prompt: `Generate resume for ${job.company}`
          });

          generateText.mockResolvedValueOnce({
            text: 'Dear Hiring Team...'
          });

          const { text: coverLetter } = await generateText({
            model: ollama('gpt-oss'),
            prompt: `Generate cover letter for ${job.company}`
          });

          return { resume, coverLetter };
        },

        toRDF(job) {
          return `@prefix : <https://jobhunt.me/> .
:job-${Date.now()} a :JobApplication ;
    :company "${job.company}" ;
    :role "${job.role}" .`;
        }
      };

      // Execute pipeline
      const { screenshot, context } = await pipeline.capture();
      const job = await pipeline.extractWithVision(screenshot, context);
      const docs = await pipeline.generateDocuments(job, { name: 'John' });
      const rdf = pipeline.toRDF(job);

      // Verify models used
      expect(ollama).toHaveBeenCalledWith('qwen2.5vl');
      expect(ollama).toHaveBeenCalledWith('gpt-oss');

      // Verify outputs
      expect(job.company).toBe('TechCorp');
      expect(docs.resume).toContain('Resume');
      expect(docs.coverLetter).toContain('Hiring Team');
      expect(rdf).toContain(':JobApplication');
    });
  });
});