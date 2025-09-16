#!/usr/bin/env node

/**
 * Job Hunt CLI V2 - Using Qwen2.5VL for Vision and GPT-OSS for Text
 *
 * A complete job hunting automation system that:
 * 1. Captures screenshots with browser context
 * 2. Extracts structured data using Qwen2.5VL vision model
 * 3. Generates documents using GPT-OSS
 * 4. Stores everything as RDF triples
 */

import { defineCommand, runMain } from 'citty';
import { z } from 'zod';
import { generateText } from 'ai';
import { ollama } from 'ollama-ai-provider-v2';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import crypto from 'node:crypto';

const execAsync = promisify(exec);

// =========================
// CONFIGURATION
// =========================

const VISION_MODEL = 'qwen2.5vl';  // Qwen 2.5 Vision-Language model
const TEXT_MODEL = 'gpt-oss';      // GPT-OSS for text generation

// =========================
// SCHEMAS (Frozen Data Structures)
// =========================

const JobPostingSchema = z.object({
  id: z.string(),
  company: z.string(),
  role: z.string(),
  location: z.string().nullable(),
  salary: z.object({
    min: z.number().nullable(),
    max: z.number().nullable(),
    currency: z.string().default('USD')
  }).nullable(),
  remote: z.enum(['remote', 'hybrid', 'onsite', 'unknown']),
  requirements: z.array(z.string()),
  benefits: z.array(z.string()),
  url: z.string().url(),
  postedDate: z.string().nullable(),
  applicationDeadline: z.string().nullable(),
  extractedAt: z.string(),
  confidence: z.number().min(0).max(1)
});

const ScreenshotMetadataSchema = z.object({
  id: z.string(),
  filepath: z.string(),
  url: z.string().url(),
  title: z.string(),
  timestamp: z.string(),
  hash: z.string(),
  browserInfo: z.object({
    name: z.string().optional(),
    version: z.string().optional(),
    windowId: z.string().optional(),
    tabId: z.string().optional()
  }).optional()
});

const ApplicationStatusSchema = z.enum([
  'bookmarked',
  'researching',
  'preparing',
  'applied',
  'acknowledged',
  'phone_screen',
  'technical_interview',
  'onsite',
  'offer',
  'rejected',
  'withdrawn',
  'ghosted'
]);

const JobApplicationSchema = z.object({
  id: z.string(),
  jobId: z.string(),
  status: ApplicationStatusSchema,
  timeline: z.array(z.object({
    status: ApplicationStatusSchema,
    timestamp: z.string(),
    notes: z.string().optional()
  })),
  documents: z.object({
    resumeVersion: z.string().nullable(),
    coverLetterVersion: z.string().nullable(),
    portfolioLinks: z.array(z.string())
  }),
  portalSubmissions: z.array(z.object({
    portal: z.string(),
    submissionId: z.string(),
    submittedAt: z.string(),
    portalStatus: z.string().optional()
  })),
  interactions: z.array(z.object({
    type: z.enum(['email', 'phone', 'message', 'interview']),
    date: z.string(),
    with: z.string().optional(),
    notes: z.string()
  }))
});

const CandidateProfileSchema = z.object({
  name: z.string(),
  email: z.string().email(),
  phone: z.string().optional(),
  location: z.string().optional(),
  headline: z.string(),
  summary: z.string(),
  experiences: z.array(z.object({
    company: z.string(),
    role: z.string(),
    start: z.string(),
    end: z.string().nullable(),
    current: z.boolean(),
    achievements: z.array(z.string()),
    technologies: z.array(z.string())
  })),
  skills: z.object({
    technical: z.array(z.string()),
    soft: z.array(z.string()),
    languages: z.array(z.object({
      name: z.string(),
      proficiency: z.enum(['native', 'fluent', 'professional', 'basic'])
    }))
  }),
  education: z.array(z.object({
    institution: z.string(),
    degree: z.string(),
    field: z.string(),
    year: z.string(),
    gpa: z.number().optional()
  })),
  preferences: z.object({
    targetRoles: z.array(z.string()),
    minSalary: z.number(),
    maxSalary: z.number().optional(),
    workMode: z.enum(['remote', 'hybrid', 'onsite', 'flexible']),
    targetCompanies: z.array(z.string()).optional(),
    avoidCompanies: z.array(z.string()).optional(),
    industries: z.array(z.string()),
    locationPreferences: z.array(z.string())
  })
});

// =========================
// CORE FUNCTIONS
// =========================

/**
 * Capture screenshot with full browser context
 */
async function captureScreenshotWithContext(outputDir = './captures') {
  await mkdir(outputDir, { recursive: true });

  const timestamp = new Date().toISOString();
  const id = `screenshot-${Date.now()}`;
  const filename = `${id}.png`;
  const filepath = resolve(outputDir, filename);

  // Capture screenshot based on platform
  if (process.platform === 'darwin') {
    // macOS: Use screencapture
    await execAsync(`screencapture -x ${filepath}`);

    // Try to get browser context via AppleScript (Safari example)
    let browserContext = {};
    try {
      const urlScript = `osascript -e 'tell application "Safari" to get URL of current tab of front window'`;
      const titleScript = `osascript -e 'tell application "Safari" to get name of current tab of front window'`;

      const { stdout: url } = await execAsync(urlScript);
      const { stdout: title } = await execAsync(titleScript);

      browserContext = {
        url: url.trim(),
        title: title.trim(),
        browserInfo: { name: 'Safari' }
      };
    } catch (err) {
      console.warn('Could not get browser context:', err.message);
      // Fallback: prompt user for URL
      browserContext = {
        url: 'https://example.com/job',
        title: 'Job Posting',
        browserInfo: { name: 'Unknown' }
      };
    }
  } else if (process.platform === 'linux') {
    // Linux: Use gnome-screenshot or scrot
    await execAsync(`gnome-screenshot -f ${filepath} || scrot ${filepath}`);
    browserContext = { url: 'https://example.com', title: 'Job Posting' };
  } else {
    throw new Error('Screenshot capture not implemented for this platform');
  }

  // Calculate hash for provenance
  const imageBuffer = await readFile(filepath);
  const hash = crypto.createHash('sha256').update(imageBuffer).digest('hex');

  const metadata = ScreenshotMetadataSchema.parse({
    id,
    filepath,
    url: browserContext.url,
    title: browserContext.title,
    timestamp,
    hash: `sha256-${hash}`,
    browserInfo: browserContext.browserInfo
  });

  // Save metadata
  await writeFile(
    resolve(outputDir, `${id}-metadata.json`),
    JSON.stringify(metadata, null, 2),
    'utf8'
  );

  return metadata;
}

/**
 * Extract job data using Qwen2.5VL vision model
 */
async function extractJobDataWithVision(screenshotPath, metadata) {
  const imageBuffer = await readFile(screenshotPath);
  const imageBase64 = imageBuffer.toString('base64');

  console.log(`🤖 Using ${VISION_MODEL} to analyze screenshot...`);

  const prompt = `You are a job posting data extractor. Analyze this screenshot and extract structured job information.

Context:
- URL: ${metadata.url}
- Page Title: ${metadata.title}

Extract the following information and return as JSON:
{
  "company": "company name",
  "role": "job title",
  "location": "city, state/country or null if remote",
  "salary": {
    "min": number or null,
    "max": number or null,
    "currency": "USD/EUR/GBP etc"
  },
  "remote": "remote/hybrid/onsite/unknown",
  "requirements": ["list", "of", "requirements"],
  "benefits": ["list", "of", "benefits"],
  "postedDate": "YYYY-MM-DD or null",
  "applicationDeadline": "YYYY-MM-DD or null"
}

Be precise and extract only what is visible. Use null for missing data.`;

  const { text } = await generateText({
    model: ollama(VISION_MODEL),
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image', image: imageBase64 }
        ]
      }
    ],
    temperature: 0.1, // Low temperature for factual extraction
    maxTokens: 2000
  });

  // Parse and freeze the extraction
  try {
    const extracted = JSON.parse(text);

    return JobPostingSchema.parse({
      id: `job-${Date.now()}`,
      ...extracted,
      url: metadata.url,
      extractedAt: metadata.timestamp,
      confidence: 0.85 // Could be computed based on model's confidence
    });
  } catch (err) {
    console.error('Failed to parse vision model output:', err);
    console.error('Raw output:', text);

    // Fallback with minimal data
    return JobPostingSchema.parse({
      id: `job-${Date.now()}`,
      company: 'Unknown',
      role: 'Unknown',
      location: null,
      salary: null,
      remote: 'unknown',
      requirements: [],
      benefits: [],
      url: metadata.url,
      postedDate: null,
      applicationDeadline: null,
      extractedAt: metadata.timestamp,
      confidence: 0.1
    });
  }
}

/**
 * Generate tailored resume using GPT-OSS
 */
async function generateTailoredResume(profile, job) {
  console.log(`✍️  Using ${TEXT_MODEL} to generate tailored resume...`);

  const prompt = `You are an expert resume writer. Create a tailored resume for this specific job.

CANDIDATE PROFILE:
${JSON.stringify(profile, null, 2)}

TARGET JOB:
Company: ${job.company}
Role: ${job.role}
Location: ${job.location || 'Remote'}
Requirements: ${job.requirements.join(', ')}

INSTRUCTIONS:
1. Emphasize experiences and skills that match the job requirements
2. Use keywords from the job posting
3. Quantify achievements with numbers
4. Keep it concise (1-2 pages)
5. Format in clean Markdown

Generate a complete, professional resume tailored to this specific role.`;

  const { text } = await generateText({
    model: ollama(TEXT_MODEL),
    prompt,
    temperature: 0.3, // Some creativity but mostly factual
    maxTokens: 3000
  });

  return text;
}

/**
 * Generate cover letter using GPT-OSS
 */
async function generateCoverLetter(profile, job) {
  console.log(`✍️  Using ${TEXT_MODEL} to generate cover letter...`);

  const prompt = `You are an expert cover letter writer. Write a compelling cover letter.

CANDIDATE: ${profile.name}
TARGET ROLE: ${job.role} at ${job.company}

KEY REQUIREMENTS TO ADDRESS:
${job.requirements.slice(0, 5).map((r, i) => `${i + 1}. ${r}`).join('\n')}

CANDIDATE'S RELEVANT EXPERIENCE:
${profile.experiences.slice(0, 3).map(exp =>
  `- ${exp.role} at ${exp.company}: ${exp.achievements[0]}`
).join('\n')}

Write a professional, engaging cover letter that:
1. Shows genuine interest in the company
2. Maps candidate's experience to job requirements
3. Demonstrates value proposition
4. Includes a strong call to action
5. Stays under 400 words

Format as a proper business letter.`;

  const { text } = await generateText({
    model: ollama(TEXT_MODEL),
    prompt,
    temperature: 0.4,
    maxTokens: 1500
  });

  return text;
}

/**
 * Convert job posting to RDF Turtle
 */
function jobToTurtle(job, screenshotMetadata, baseIRI = 'https://jobhunt.me/') {
  const salaryString = job.salary
    ? `:salary "${job.salary.min || 0}-${job.salary.max || 0} ${job.salary.currency}" ;`
    : '';

  const requirements = job.requirements
    .map(req => `    :requires "${req.replace(/"/g, '\\"')}" ;`)
    .join('\n');

  return `@prefix : <${baseIRI}> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
@prefix prov: <http://www.w3.org/ns/prov#> .

:${job.id} a :JobPosting ;
    :company "${job.company}" ;
    :role "${job.role}" ;
    ${job.location ? `:location "${job.location}" ;` : ''}
    ${salaryString}
    :workMode "${job.remote}" ;
    :url <${job.url}> ;
    :extractedAt "${job.extractedAt}"^^xsd:dateTime ;
    :confidence ${job.confidence} ;
${requirements}
    prov:wasDerivedFrom :${screenshotMetadata.id} .

:${screenshotMetadata.id} a :Screenshot ;
    :hash "${screenshotMetadata.hash}" ;
    :filepath "${screenshotMetadata.filepath}" ;
    :pageUrl <${screenshotMetadata.url}> ;
    :pageTitle "${screenshotMetadata.title}" ;
    :capturedAt "${screenshotMetadata.timestamp}"^^xsd:dateTime .

:extraction-${Date.now()} a prov:Activity ;
    prov:used :${screenshotMetadata.id} ;
    prov:wasAssociatedWith :${VISION_MODEL} ;
    prov:generated :${job.id} ;
    prov:endedAtTime "${job.extractedAt}"^^xsd:dateTime .
`;
}

/**
 * Generate application tracking report
 */
function generateTrackingReport(jobs, applications, format = 'markdown') {
  if (format === 'json') {
    return JSON.stringify({ jobs, applications }, null, 2);
  }

  const statusGroups = {};
  applications.forEach(app => {
    const currentStatus = app.timeline[app.timeline.length - 1].status;
    if (!statusGroups[currentStatus]) statusGroups[currentStatus] = [];

    const job = jobs.find(j => j.id === app.jobId);
    statusGroups[currentStatus].push({ app, job });
  });

  let report = `# Job Hunt Tracker
Generated: ${new Date().toISOString()}

## Summary
- **Total Jobs Tracked:** ${jobs.length}
- **Total Applications:** ${applications.length}
- **High Confidence Extractions:** ${jobs.filter(j => j.confidence > 0.8).length}

`;

  // Status funnel
  const statusOrder = ['bookmarked', 'preparing', 'applied', 'phone_screen', 'technical_interview', 'onsite', 'offer', 'rejected'];

  report += '## Application Funnel\n\n';
  statusOrder.forEach(status => {
    const count = statusGroups[status]?.length || 0;
    if (count > 0) {
      report += `### ${status.replace(/_/g, ' ').toUpperCase()} (${count})\n\n`;

      statusGroups[status].forEach(({ app, job }) => {
        if (job) {
          report += `- **${job.company}** - ${job.role}\n`;
          report += `  - Location: ${job.location || 'Remote'}\n`;
          report += `  - Work Mode: ${job.remote}\n`;
          if (job.salary) {
            report += `  - Salary: $${job.salary.min}-${job.salary.max} ${job.salary.currency}\n`;
          }
          report += `  - Applied: ${app.timeline.find(t => t.status === 'applied')?.timestamp || 'N/A'}\n`;
          report += `  - Current Status: ${app.timeline[app.timeline.length - 1].status}\n`;
          report += `  - [View Posting](${job.url})\n\n`;
        }
      });
    }
  });

  return report;
}

// =========================
// CLI COMMANDS
// =========================

const captureCommand = defineCommand({
  meta: {
    name: 'capture',
    description: 'Capture and analyze job posting screenshot'
  },
  args: {
    output: {
      type: 'string',
      description: 'Output directory',
      default: './job-hunt-data'
    },
    noVision: {
      type: 'boolean',
      description: 'Skip vision analysis',
      default: false
    }
  },
  async run({ args }) {
    try {
      console.log('📸 Capturing screenshot with browser context...');

      const screenshotDir = resolve(args.output, 'screenshots');
      const metadata = await captureScreenshotWithContext(screenshotDir);

      console.log(`✅ Screenshot captured: ${metadata.id}`);
      console.log(`   URL: ${metadata.url}`);
      console.log(`   Hash: ${metadata.hash}`);

      if (!args.noVision) {
        const jobData = await extractJobDataWithVision(metadata.filepath, metadata);

        console.log('\n📋 Extracted Job Data:');
        console.log(`   Company: ${jobData.company}`);
        console.log(`   Role: ${jobData.role}`);
        console.log(`   Location: ${jobData.location || 'Not specified'}`);
        console.log(`   Work Mode: ${jobData.remote}`);
        console.log(`   Confidence: ${(jobData.confidence * 100).toFixed(1)}%`);

        // Save as Turtle
        const ttl = jobToTurtle(jobData, metadata);
        const ttlDir = resolve(args.output, 'jobs');
        await mkdir(ttlDir, { recursive: true });

        const ttlPath = resolve(ttlDir, `${jobData.id}.ttl`);
        await writeFile(ttlPath, ttl, 'utf8');
        console.log(`\n✅ RDF saved to: ${ttlPath}`);

        // Save as JSON for easy access
        const jsonPath = resolve(ttlDir, `${jobData.id}.json`);
        await writeFile(jsonPath, JSON.stringify(jobData, null, 2), 'utf8');
        console.log(`✅ JSON saved to: ${jsonPath}`);

        // Initialize application tracking
        const appDir = resolve(args.output, 'applications');
        await mkdir(appDir, { recursive: true });

        const application = JobApplicationSchema.parse({
          id: `app-${Date.now()}`,
          jobId: jobData.id,
          status: 'bookmarked',
          timeline: [{
            status: 'bookmarked',
            timestamp: new Date().toISOString(),
            notes: 'Captured via screenshot'
          }],
          documents: {
            resumeVersion: null,
            coverLetterVersion: null,
            portfolioLinks: []
          },
          portalSubmissions: [],
          interactions: []
        });

        const appPath = resolve(appDir, `${application.id}.json`);
        await writeFile(appPath, JSON.stringify(application, null, 2), 'utf8');
        console.log(`✅ Application tracking initialized: ${application.id}`);
      }
    } catch (error) {
      console.error('❌ Error:', error.message);
      process.exit(1);
    }
  }
});

const applyCommand = defineCommand({
  meta: {
    name: 'apply',
    description: 'Generate application materials for a job'
  },
  args: {
    job: {
      type: 'positional',
      description: 'Job ID or path to job JSON',
      required: true
    },
    profile: {
      type: 'string',
      description: 'Path to profile JSON',
      default: './profile.json'
    },
    output: {
      type: 'string',
      description: 'Output directory',
      default: './applications'
    }
  },
  async run({ args }) {
    try {
      // Load job data
      let job;
      const jobPath = args.job.endsWith('.json')
        ? args.job
        : resolve('./job-hunt-data/jobs', `${args.job}.json`);

      if (!existsSync(jobPath)) {
        throw new Error(`Job not found: ${args.job}`);
      }

      const jobData = await readFile(jobPath, 'utf8');
      job = JobPostingSchema.parse(JSON.parse(jobData));

      console.log(`\n📋 Generating materials for: ${job.company} - ${job.role}`);

      // Load profile
      if (!existsSync(args.profile)) {
        throw new Error(`Profile not found: ${args.profile}. Create one first.`);
      }

      const profileData = await readFile(args.profile, 'utf8');
      const profile = CandidateProfileSchema.parse(JSON.parse(profileData));

      // Generate materials
      const resume = await generateTailoredResume(profile, job);
      const coverLetter = await generateCoverLetter(profile, job);

      // Save outputs
      const outputDir = resolve(args.output, job.id);
      await mkdir(outputDir, { recursive: true });

      const resumePath = resolve(outputDir, 'resume.md');
      const coverPath = resolve(outputDir, 'cover-letter.md');

      await writeFile(resumePath, resume, 'utf8');
      await writeFile(coverPath, coverLetter, 'utf8');

      console.log(`\n✅ Materials saved to: ${outputDir}`);
      console.log(`   - Resume: ${resumePath}`);
      console.log(`   - Cover Letter: ${coverPath}`);

      // Update application status
      const appDir = './job-hunt-data/applications';
      const appFiles = await readdir(appDir);

      for (const file of appFiles) {
        if (file.endsWith('.json')) {
          const appPath = resolve(appDir, file);
          const appData = JSON.parse(await readFile(appPath, 'utf8'));

          if (appData.jobId === job.id) {
            appData.timeline.push({
              status: 'preparing',
              timestamp: new Date().toISOString(),
              notes: 'Generated application materials'
            });
            appData.documents.resumeVersion = `resume-${Date.now()}`;
            appData.documents.coverLetterVersion = `cover-${Date.now()}`;

            await writeFile(appPath, JSON.stringify(appData, null, 2), 'utf8');
            console.log(`✅ Application status updated to: preparing`);
            break;
          }
        }
      }
    } catch (error) {
      console.error('❌ Error:', error.message);
      process.exit(1);
    }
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
      description: 'Output format: md, json',
      default: 'md'
    }
  },
  async run({ args }) {
    try {
      // Load all jobs and applications
      const jobsDir = './job-hunt-data/jobs';
      const appsDir = './job-hunt-data/applications';

      const jobs = [];
      const applications = [];

      if (existsSync(jobsDir)) {
        const jobFiles = await readdir(jobsDir);
        for (const file of jobFiles) {
          if (file.endsWith('.json')) {
            const data = await readFile(resolve(jobsDir, file), 'utf8');
            jobs.push(JSON.parse(data));
          }
        }
      }

      if (existsSync(appsDir)) {
        const appFiles = await readdir(appsDir);
        for (const file of appFiles) {
          if (file.endsWith('.json')) {
            const data = await readFile(resolve(appsDir, file), 'utf8');
            applications.push(JSON.parse(data));
          }
        }
      }

      const report = generateTrackingReport(jobs, applications, args.format);
      console.log(report);
    } catch (error) {
      console.error('❌ Error:', error.message);
      process.exit(1);
    }
  }
});

// Main CLI
const main = defineCommand({
  meta: {
    name: 'job-hunt',
    version: '2.0.0',
    description: 'Job hunting automation with Qwen2.5VL vision and GPT-OSS text generation'
  },
  subCommands: {
    capture: captureCommand,
    apply: applyCommand,
    track: trackCommand
  }
});

// Required imports
import { readdir } from 'node:fs/promises';

runMain(main);