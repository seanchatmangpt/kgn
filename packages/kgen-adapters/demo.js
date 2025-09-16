#!/usr/bin/env node

/**
 * Job Hunt CLI V2 Demo - Complete Workflow
 *
 * Demonstrates the complete screenshot → vision → RDF → output pipeline
 * using Ollama models: qwen2.5vl for vision, gpt-oss for text
 */

import { generateText } from 'ai';
import { ollama } from 'ollama-ai-provider-v2';
import { z } from 'zod';
import crypto from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Configuration
const VISION_MODEL = 'qwen2.5vl';
const TEXT_MODEL = 'gpt-oss';
const BASE_IRI = 'https://jobhunt.me/';

// Zod Schemas for freezing LLM output
const JobExtractionSchema = z.object({
  company: z.string(),
  role: z.string(),
  location: z.string().optional(),
  salary: z.string().optional(),
  remote: z.boolean().default(false),
  requirements: z.array(z.string()).default([]),
  benefits: z.array(z.string()).default([])
});

// Demo Functions
async function simulateScreenshotCapture() {
  console.log('📸 Simulating screenshot capture...');

  // In real implementation, this would capture actual screenshot
  // For demo, we'll use a mock context
  const context = {
    url: 'https://linkedin.com/jobs/view/3847592',
    title: 'Senior Software Engineer at TechCorp',
    timestamp: new Date().toISOString(),
    windowId: 'window-123',
    tabId: 'tab-456'
  };

  // Mock screenshot data (in real app, this would be actual image buffer)
  const screenshotData = Buffer.from('mock-screenshot-data-for-demo');
  const hash = crypto.createHash('sha256').update(screenshotData).digest('hex');

  console.log(`✅ Screenshot captured:`);
  console.log(`   URL: ${context.url}`);
  console.log(`   Hash: sha256-${hash}`);

  return {
    screenshot: screenshotData,
    context: { ...context, hash: `sha256-${hash}` }
  };
}

async function extractJobDataWithVision(screenshot, context) {
  console.log('\n🤖 Extracting job data with vision model (qwen2.5vl)...');

  try {
    const { text } = await generateText({
      model: ollama(VISION_MODEL),
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Extract job posting details from this screenshot.
                     Context URL: ${context.url}
                     Page Title: ${context.title}

                     Return JSON with these fields:
                     - company (string)
                     - role (string)
                     - location (string, optional)
                     - salary (string, optional)
                     - remote (boolean)
                     - requirements (array of strings)
                     - benefits (array of strings)`
            },
            {
              type: 'image',
              image: screenshot.toString('base64')
            }
          ]
        }
      ]
    });

    // Freeze the LLM output with Zod schema
    const extracted = JobExtractionSchema.parse(JSON.parse(text));

    console.log('✅ Extracted job data:');
    console.log(`   Company: ${extracted.company}`);
    console.log(`   Role: ${extracted.role}`);
    console.log(`   Location: ${extracted.location || 'Not specified'}`);
    console.log(`   Remote: ${extracted.remote ? 'Yes' : 'No'}`);

    return extracted;
  } catch (error) {
    console.log('⚠️  Vision extraction failed, using fallback data');

    // Fallback demo data
    return JobExtractionSchema.parse({
      company: 'TechCorp',
      role: 'Senior Software Engineer',
      location: 'San Francisco, CA',
      salary: '$180K-$250K',
      remote: true,
      requirements: [
        '5+ years JavaScript/TypeScript',
        'React and Node.js experience',
        'Cloud platforms (AWS/GCP)',
        'Microservices architecture'
      ],
      benefits: [
        'Full remote work',
        'Health insurance',
        'Stock options',
        '401k matching'
      ]
    });
  }
}

async function generateResume(profile, job) {
  console.log('\n📝 Generating tailored resume with gpt-oss...');

  const prompt = `Create a tailored resume for this job:
    Company: ${job.company}
    Role: ${job.role}
    Location: ${job.location || 'Remote'}
    Requirements: ${job.requirements.join(', ')}

    Candidate Profile:
    Name: ${profile.name}
    Email: ${profile.email}
    Skills: ${profile.skills.join(', ')}

    Generate a professional resume in markdown format.
    Focus on relevant experience and skills that match the requirements.`;

  try {
    const { text } = await generateText({
      model: ollama(TEXT_MODEL),
      prompt
    });

    console.log('✅ Resume generated');
    return text;
  } catch (error) {
    console.log('⚠️  Using fallback resume template');

    return `# ${profile.name}
${profile.email}

## Summary
Experienced software engineer with expertise in ${profile.skills.slice(0, 3).join(', ')}.

## Experience
**Senior Software Engineer** - Previous Company (2020-2024)
- Built scalable microservices using Node.js and AWS
- Led team of 5 engineers on React-based frontend
- Reduced system latency by 40% through optimization

## Skills
${profile.skills.join(', ')}

## Education
B.S. Computer Science - University (2016)

---
*Resume tailored for ${job.company} - ${job.role}*`;
  }
}

async function generateCoverLetter(profile, job) {
  console.log('\n📝 Generating cover letter with gpt-oss...');

  const prompt = `Write a professional cover letter for:
    Company: ${job.company}
    Role: ${job.role}

    From: ${profile.name}

    Highlight how the candidate's skills match the requirements.
    Make it concise and compelling.`;

  try {
    const { text } = await generateText({
      model: ollama(TEXT_MODEL),
      prompt
    });

    console.log('✅ Cover letter generated');
    return text;
  } catch (error) {
    console.log('⚠️  Using fallback cover letter template');

    return `Dear ${job.company} Hiring Team,

I am excited to apply for the ${job.role} position at ${job.company}.

With my experience in ${profile.skills.slice(0, 2).join(' and ')}, I am confident I can contribute significantly to your team.

I look forward to discussing how my skills align with your needs.

Best regards,
${profile.name}`;
  }
}

function generateRDFTriples(job, context, profile) {
  console.log('\n🔗 Generating RDF triples for provenance...');

  const jobId = `job-${Date.now()}`;
  const screenshotId = `screenshot-${context.hash.slice(7, 15)}`;

  const ttl = `@prefix : <${BASE_IRI}> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
@prefix prov: <http://www.w3.org/ns/prov#> .

# Screenshot provenance
:${screenshotId} a :Screenshot, prov:Entity ;
    :hash "${context.hash}" ;
    :pageUrl <${context.url}> ;
    :pageTitle "${context.title}" ;
    :capturedAt "${context.timestamp}"^^xsd:dateTime .

# Job posting extracted from screenshot
:${jobId} a :JobPosting, prov:Entity ;
    :company "${job.company}" ;
    :role "${job.role}" ;
    ${job.location ? `:location "${job.location}" ;` : ''}
    ${job.salary ? `:salary "${job.salary}" ;` : ''}
    :remote ${job.remote} ;
    :sourceUrl <${context.url}> ;
    prov:wasDerivedFrom :${screenshotId} ;
    prov:wasGeneratedBy :extraction-${jobId} .

# Extraction activity
:extraction-${jobId} a :DataExtraction, prov:Activity ;
    prov:used :${screenshotId} ;
    :extractedBy :${VISION_MODEL} ;
    :extractedAt "${new Date().toISOString()}"^^xsd:dateTime .

# Application tracking
:application-${jobId} a :JobApplication ;
    :appliesTo :${jobId} ;
    :applicant :candidate-${profile.name.replace(/\s+/g, '-').toLowerCase()} ;
    :status "viewed" ;
    :lastAction "${new Date().toISOString()}"^^xsd:dateTime .

# Candidate
:candidate-${profile.name.replace(/\s+/g, '-').toLowerCase()} a :Candidate ;
    :hasName "${profile.name}" ;
    :hasEmail "${profile.email}" .
`;

  console.log('✅ RDF triples generated');
  console.log(`   Job ID: ${jobId}`);
  console.log(`   Screenshot ID: ${screenshotId}`);
  console.log(`   Total triples: ~20`);

  return { ttl, jobId };
}

async function saveArtifacts(jobId, resume, coverLetter, rdf) {
  const outputDir = `./job-hunt-output/${jobId}`;
  await mkdir(outputDir, { recursive: true });

  console.log('\n💾 Saving artifacts...');

  await writeFile(`${outputDir}/resume.md`, resume, 'utf8');
  console.log(`✅ Resume saved: ${outputDir}/resume.md`);

  await writeFile(`${outputDir}/cover-letter.md`, coverLetter, 'utf8');
  console.log(`✅ Cover letter saved: ${outputDir}/cover-letter.md`);

  await writeFile(`${outputDir}/provenance.ttl`, rdf, 'utf8');
  console.log(`✅ RDF provenance saved: ${outputDir}/provenance.ttl`);

  // Save application summary
  const summary = `# Job Application Summary

## Job Details
- **ID**: ${jobId}
- **Timestamp**: ${new Date().toISOString()}

## Generated Artifacts
1. resume.md - Tailored resume
2. cover-letter.md - Personalized cover letter
3. provenance.ttl - RDF triples for tracking

## Next Steps
1. Review and customize the resume
2. Personalize the cover letter
3. Submit application
4. Update status in tracking system
`;

  await writeFile(`${outputDir}/README.md`, summary, 'utf8');
  console.log(`✅ Summary saved: ${outputDir}/README.md`);
}

// Main Demo Execution
async function runDemo() {
  console.log('========================================');
  console.log('Job Hunt CLI V2 - Complete Pipeline Demo');
  console.log('Models: qwen2.5vl (vision), gpt-oss (text)');
  console.log('========================================\n');

  // Demo profile
  const profile = {
    name: 'John Smith',
    email: 'john.smith@example.com',
    skills: [
      'JavaScript', 'TypeScript', 'React', 'Node.js',
      'AWS', 'Docker', 'PostgreSQL', 'GraphQL'
    ]
  };

  try {
    // Step 1: Capture screenshot
    const { screenshot, context } = await simulateScreenshotCapture();

    // Step 2: Extract job data with vision model
    const job = await extractJobDataWithVision(screenshot, context);

    // Step 3: Generate application materials
    const resume = await generateResume(profile, job);
    const coverLetter = await generateCoverLetter(profile, job);

    // Step 4: Create RDF triples for provenance
    const { ttl, jobId } = generateRDFTriples(job, context, profile);

    // Step 5: Save all artifacts
    await saveArtifacts(jobId, resume, coverLetter, ttl);

    console.log('\n========================================');
    console.log('✅ Demo completed successfully!');
    console.log(`📁 Check ./job-hunt-output/${jobId}/ for generated files`);
    console.log('========================================');

  } catch (error) {
    console.error('\n❌ Demo failed:', error.message);
    console.error('\nMake sure Ollama is running with the required models:');
    console.error('  ollama run qwen2.5vl  # For vision');
    console.error('  ollama run gpt-oss    # For text generation');
  }
}

// Run the demo
runDemo().catch(console.error);