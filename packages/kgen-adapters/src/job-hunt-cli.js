#!/usr/bin/env node

/**
 * Job Hunt CLI - Screenshot → Vision → Turtle → Output
 *
 * A complete job hunting automation system that:
 * 1. Captures screenshots with browser context
 * 2. Extracts structured data using vision models
 * 3. Stores everything as RDF triples
 * 4. Generates resumes, cover letters, and tracking reports
 */

import { defineCommand, runMain } from 'citty';
import { z } from 'zod';
import { generateText } from 'ai';
import { ollama } from 'ollama-ai-provider-v2';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import crypto from 'node:crypto';

const execAsync = promisify(exec);

// =========================
// SCHEMAS
// =========================

const JobApplicationSchema = z.object({
  id: z.string(),
  company: z.string(),
  role: z.string(),
  location: z.string().optional(),
  url: z.string().url(),
  salary: z.string().optional(),
  remote: z.boolean().default(false),
  status: z.enum(['viewed', 'saved', 'applied', 'interviewing', 'rejected', 'offer']),
  capturedAt: z.string(),
  derivedFrom: z.string() // screenshot hash
});

const ScreenshotContextSchema = z.object({
  url: z.string().url(),
  title: z.string(),
  timestamp: z.string(),
  windowId: z.string().optional(),
  tabId: z.string().optional(),
  imagePath: z.string(),
  imageHash: z.string()
});

const CandidateProfileSchema = z.object({
  name: z.string(),
  email: z.string().email(),
  phone: z.string().optional(),
  location: z.string().optional(),
  experiences: z.array(z.object({
    company: z.string(),
    role: z.string(),
    start: z.string(),
    end: z.string().nullable(),
    achievements: z.array(z.string())
  })),
  skills: z.array(z.string()),
  education: z.array(z.object({
    institution: z.string(),
    degree: z.string(),
    year: z.string()
  })),
  preferences: z.object({
    minSalary: z.number(),
    maxCommute: z.number().optional(),
    remoteOnly: z.boolean(),
    industries: z.array(z.string())
  })
});

// =========================
// CORE FUNCTIONS
// =========================

/**
 * Capture screenshot with browser context
 */
async function captureScreenshot(outputDir = './captures') {
  await mkdir(outputDir, { recursive: true });

  const timestamp = new Date().toISOString();
  const filename = `screenshot-${Date.now()}.png`;
  const filepath = resolve(outputDir, filename);

  // Use screencapture on macOS (or alternative tools on other platforms)
  if (process.platform === 'darwin') {
    await execAsync(`screencapture -x ${filepath}`);
  } else {
    throw new Error('Screenshot capture not implemented for this platform');
  }

  // Get active browser context (this would need browser extension or AppleScript)
  // For now, we'll simulate with a prompt
  const context = {
    url: 'https://example.com/job/123', // Would get from browser
    title: 'Software Engineer - Example Corp', // Would get from browser
    timestamp,
    imagePath: filepath
  };

  // Calculate image hash for provenance
  const imageBuffer = await readFile(filepath);
  const hash = crypto.createHash('sha256').update(imageBuffer).digest('hex');
  context.imageHash = `sha256-${hash}`;

  return ScreenshotContextSchema.parse(context);
}

/**
 * Extract job data from screenshot using vision model
 */
async function extractJobData(screenshot, context) {
  const imageBase64 = screenshot.toString('base64');

  const { text } = await generateText({
    model: ollama('llava'), // or llama3.2-vision
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: `Extract job application data from this screenshot.
                   Return JSON with: company, role, location, salary (if visible), remote (true/false).
                   Context URL: ${context.url}`
          },
          {
            type: 'image',
            image: imageBase64
          }
        ]
      }
    ]
  });

  // Parse and freeze the LLM output
  try {
    const extracted = JSON.parse(text);
    return JobApplicationSchema.parse({
      id: `job-${Date.now()}`,
      ...extracted,
      url: context.url,
      status: 'viewed',
      capturedAt: context.timestamp,
      derivedFrom: context.imageHash
    });
  } catch (err) {
    console.error('Failed to parse LLM output:', err);
    // Fallback to basic data
    return JobApplicationSchema.parse({
      id: `job-${Date.now()}`,
      company: 'Unknown',
      role: 'Unknown',
      url: context.url,
      status: 'viewed',
      capturedAt: context.timestamp,
      derivedFrom: context.imageHash
    });
  }
}

/**
 * Convert job application to Turtle RDF
 */
function jobToTurtle(job, baseIRI = 'https://jobhunt.me/') {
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
}

/**
 * Load or create candidate profile
 */
async function loadProfile(profilePath = './profile.json') {
  if (existsSync(profilePath)) {
    const data = await readFile(profilePath, 'utf8');
    return CandidateProfileSchema.parse(JSON.parse(data));
  }

  // Create default profile
  return {
    name: 'Your Name',
    email: 'you@example.com',
    experiences: [],
    skills: [],
    education: [],
    preferences: {
      minSalary: 100000,
      remoteOnly: false,
      industries: []
    }
  };
}

/**
 * Generate tailored resume for a job
 */
async function generateResume(profile, job) {
  const prompt = `
    Create a tailored resume for this job:
    Company: ${job.company}
    Role: ${job.role}

    Candidate profile:
    ${JSON.stringify(profile, null, 2)}

    Return a professional resume in markdown format.
  `;

  const { text } = await generateText({
    model: ollama('llama3.2'),
    prompt
  });

  return text;
}

/**
 * Generate cover letter
 */
async function generateCoverLetter(profile, job) {
  const prompt = `
    Write a cover letter for:
    Company: ${job.company}
    Role: ${job.role}

    From: ${profile.name}

    Make it professional and specific to the role.
  `;

  const { text } = await generateText({
    model: ollama('llama3.2'),
    prompt
  });

  return text;
}

// =========================
// CLI COMMANDS
// =========================

const captureCommand = defineCommand({
  meta: {
    name: 'capture',
    description: 'Capture job posting screenshot and extract data'
  },
  args: {
    output: {
      type: 'string',
      description: 'Output directory for captures',
      default: './job-hunt-data'
    },
    vision: {
      type: 'boolean',
      description: 'Use vision model to extract data',
      default: true
    }
  },
  async run({ args }) {
    console.log('📸 Capturing screenshot...');

    // Capture screenshot with context
    const context = await captureScreenshot(`${args.output}/screenshots`);
    console.log(`✅ Screenshot saved: ${context.imagePath}`);
    console.log(`   URL: ${context.url}`);
    console.log(`   Hash: ${context.imageHash}`);

    if (args.vision) {
      console.log('🤖 Extracting job data with vision model...');

      const screenshot = await readFile(context.imagePath);
      const job = await extractJobData(screenshot, context);

      console.log('📋 Extracted job:');
      console.log(`   Company: ${job.company}`);
      console.log(`   Role: ${job.role}`);
      console.log(`   Location: ${job.location || 'Not specified'}`);

      // Save as Turtle
      const ttl = jobToTurtle(job);
      const ttlPath = `${args.output}/jobs/${job.id}.ttl`;
      await mkdir(`${args.output}/jobs`, { recursive: true });
      await writeFile(ttlPath, ttl, 'utf8');
      console.log(`✅ Saved to: ${ttlPath}`);

      // Also save as JSON for easy access
      const jsonPath = `${args.output}/jobs/${job.id}.json`;
      await writeFile(jsonPath, JSON.stringify(job, null, 2), 'utf8');
    }
  }
});

const applyCommand = defineCommand({
  meta: {
    name: 'apply',
    description: 'Generate resume and cover letter for a captured job'
  },
  args: {
    job: {
      type: 'positional',
      description: 'Job ID or path to job JSON',
      required: true
    },
    profile: {
      type: 'string',
      description: 'Path to candidate profile JSON',
      default: './profile.json'
    },
    output: {
      type: 'string',
      description: 'Output directory',
      default: './applications'
    }
  },
  async run({ args }) {
    // Load job data
    let job;
    if (existsSync(args.job)) {
      const data = await readFile(args.job, 'utf8');
      job = JobApplicationSchema.parse(JSON.parse(data));
    } else {
      const jobPath = `./job-hunt-data/jobs/${args.job}.json`;
      if (!existsSync(jobPath)) {
        throw new Error(`Job not found: ${args.job}`);
      }
      const data = await readFile(jobPath, 'utf8');
      job = JobApplicationSchema.parse(JSON.parse(data));
    }

    console.log(`📄 Generating application for: ${job.company} - ${job.role}`);

    // Load profile
    const profile = await loadProfile(args.profile);

    // Generate documents
    console.log('✍️  Generating tailored resume...');
    const resume = await generateResume(profile, job);

    console.log('✍️  Generating cover letter...');
    const coverLetter = await generateCoverLetter(profile, job);

    // Save outputs
    const outputDir = `${args.output}/${job.id}`;
    await mkdir(outputDir, { recursive: true });

    await writeFile(`${outputDir}/resume.md`, resume, 'utf8');
    await writeFile(`${outputDir}/cover-letter.md`, coverLetter, 'utf8');

    // Update job status
    job.status = 'applied';
    await writeFile(`./job-hunt-data/jobs/${job.id}.json`, JSON.stringify(job, null, 2), 'utf8');

    console.log(`✅ Application materials saved to: ${outputDir}`);
  }
});

const trackCommand = defineCommand({
  meta: {
    name: 'track',
    description: 'View job application tracking report'
  },
  args: {
    format: {
      type: 'string',
      description: 'Output format: md, html, json',
      default: 'md'
    }
  },
  async run({ args }) {
    const jobsDir = './job-hunt-data/jobs';

    if (!existsSync(jobsDir)) {
      console.log('No jobs tracked yet. Use "capture" to start tracking.');
      return;
    }

    // Load all jobs
    const files = await readdir(jobsDir);
    const jobs = [];

    for (const file of files) {
      if (file.endsWith('.json')) {
        const data = await readFile(`${jobsDir}/${file}`, 'utf8');
        jobs.push(JSON.parse(data));
      }
    }

    // Generate report
    const report = generateTrackingReport(jobs, args.format);
    console.log(report);
  }
});

function generateTrackingReport(jobs, format) {
  if (format === 'json') {
    return JSON.stringify(jobs, null, 2);
  }

  const byStatus = {};
  jobs.forEach(job => {
    if (!byStatus[job.status]) byStatus[job.status] = [];
    byStatus[job.status].push(job);
  });

  let report = '# Job Application Tracker\n\n';
  report += `**Total Applications:** ${jobs.length}\n\n`;

  for (const [status, statusJobs] of Object.entries(byStatus)) {
    report += `## ${status.charAt(0).toUpperCase() + status.slice(1)} (${statusJobs.length})\n\n`;

    statusJobs.forEach(job => {
      report += `- **${job.company}** - ${job.role}\n`;
      report += `  - Location: ${job.location || 'Not specified'}\n`;
      report += `  - URL: ${job.url}\n`;
      report += `  - Captured: ${job.capturedAt}\n\n`;
    });
  }

  return report;
}

// Main CLI
const main = defineCommand({
  meta: {
    name: 'job-hunt',
    version: '1.0.0',
    description: 'Job hunting automation with screenshots and AI'
  },
  subCommands: {
    capture: captureCommand,
    apply: applyCommand,
    track: trackCommand
  }
});

// Add readdir import
import { readdir } from 'node:fs/promises';

runMain(main);