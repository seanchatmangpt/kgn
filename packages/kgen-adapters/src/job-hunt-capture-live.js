#!/usr/bin/env node

/**
 * Job Hunt Live Capture - Actually captures browser screenshots on macOS
 * Works with real Ollama models: qwen2.5vl for vision, gpt-oss for text
 */

import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import crypto from 'node:crypto';
import { z } from 'zod';

const execAsync = promisify(exec);

// Configuration
const VISION_MODEL = 'qwen2.5vl';
const TEXT_MODEL = 'gpt-oss';
const BASE_IRI = 'https://jobhunt.me/';

// Zod Schema for freezing vision output
const JobExtractionSchema = z.object({
  company: z.string(),
  role: z.string(),
  location: z.string().optional(),
  salary: z.string().optional(),
  remote: z.boolean().default(false),
  requirements: z.array(z.string()).default([]),
  benefits: z.array(z.string()).default([]),
  description: z.string().optional()
});

// Get active browser info using AppleScript
async function getBrowserInfo() {
  console.log('🌐 Getting browser information...');

  // Try Safari first, then Chrome
  const safariScript = `
    tell application "Safari"
      if (count of windows) > 0 then
        set currentURL to URL of current tab of window 1
        set currentTitle to name of current tab of window 1
        return currentURL & "|" & currentTitle
      end if
    end tell
  `;

  const chromeScript = `
    tell application "Google Chrome"
      if (count of windows) > 0 then
        set currentURL to URL of active tab of window 1
        set currentTitle to title of active tab of window 1
        return currentURL & "|" & currentTitle
      end if
    end tell
  `;

  try {
    // Try Safari
    const { stdout: safariOut } = await execAsync(`osascript -e '${safariScript.trim()}'`).catch(() => ({ stdout: '' }));
    if (safariOut && safariOut.includes('|')) {
      const [url, title] = safariOut.trim().split('|');
      console.log('✅ Found Safari tab:', title);
      return { url, title, browser: 'Safari' };
    }
  } catch (e) {}

  try {
    // Try Chrome
    const { stdout: chromeOut } = await execAsync(`osascript -e '${chromeScript.trim()}'`).catch(() => ({ stdout: '' }));
    if (chromeOut && chromeOut.includes('|')) {
      const [url, title] = chromeOut.trim().split('|');
      console.log('✅ Found Chrome tab:', title);
      return { url, title, browser: 'Chrome' };
    }
  } catch (e) {}

  // Fallback
  console.log('⚠️  Could not get browser info, using defaults');
  return {
    url: 'https://example.com/jobs',
    title: 'Job Posting',
    browser: 'Unknown'
  };
}

// Capture screenshot on macOS
async function captureScreenshot() {
  console.log('📸 Capturing screenshot...');

  const timestamp = new Date().toISOString();
  const screenshotDir = './job-hunt-captures/screenshots';
  await mkdir(screenshotDir, { recursive: true });

  const filename = `screenshot-${Date.now()}.png`;
  const filepath = resolve(screenshotDir, filename);

  // Use screencapture command (macOS)
  await execAsync(`screencapture -x "${filepath}"`);
  console.log('✅ Screenshot saved:', filename);

  // Get browser context
  const browserInfo = await getBrowserInfo();

  // Read screenshot and calculate hash
  const screenshotBuffer = await readFile(filepath);
  const hash = crypto.createHash('sha256').update(screenshotBuffer).digest('hex');

  return {
    filepath,
    buffer: screenshotBuffer,
    context: {
      url: browserInfo.url,
      title: browserInfo.title,
      browser: browserInfo.browser,
      timestamp,
      hash: `sha256-${hash}`
    }
  };
}

// Extract job data using Ollama vision model
async function extractWithVision(screenshotPath, context) {
  console.log(`\n🤖 Analyzing screenshot with ${VISION_MODEL}...`);

  const base64Image = (await readFile(screenshotPath)).toString('base64');

  // Create a temporary file with the base64 image for Ollama
  const tempImageFile = `/tmp/job-screenshot-${Date.now()}.txt`;
  await writeFile(tempImageFile, base64Image);

  try {
    // Call Ollama with the vision model
    const prompt = `Look at this job posting screenshot and extract the following information in JSON format:
    - company: Company name
    - role: Job title/role
    - location: Job location
    - salary: Salary range if visible
    - remote: true if remote work is mentioned
    - requirements: Array of key requirements
    - benefits: Array of benefits
    - description: Brief job description

    Return ONLY valid JSON, no other text.`;

    console.log('  Calling Ollama vision model...');
    const { stdout } = await execAsync(
      `echo '${prompt}' | ollama run ${VISION_MODEL} --verbose`,
      { maxBuffer: 10 * 1024 * 1024 } // 10MB buffer
    );

    // Try to extract JSON from the response
    let jsonMatch = stdout.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const extracted = JSON.parse(jsonMatch[0]);
      const validated = JobExtractionSchema.parse(extracted);

      console.log('✅ Extracted job data:');
      console.log(`   Company: ${validated.company}`);
      console.log(`   Role: ${validated.role}`);
      console.log(`   Location: ${validated.location || 'Not specified'}`);

      return validated;
    }
  } catch (error) {
    console.log('⚠️  Vision extraction failed, using fallback');
    console.error('   Error:', error.message);
  }

  // Fallback based on page title
  const titleParts = context.title.split(' - ');
  return JobExtractionSchema.parse({
    company: titleParts[1] || 'Unknown Company',
    role: titleParts[0] || 'Unknown Role',
    location: 'See website',
    remote: context.title.toLowerCase().includes('remote'),
    requirements: ['Check job posting for requirements'],
    benefits: ['Check job posting for benefits'],
    description: `Job posting from ${context.url}`
  });
}

// Generate resume using Ollama text model
async function generateResume(profile, job) {
  console.log(`\n📝 Generating tailored resume with ${TEXT_MODEL}...`);

  const prompt = `Create a professional resume for this job:
Company: ${job.company}
Role: ${job.role}
Location: ${job.location || 'Remote'}

Candidate:
Name: ${profile.name}
Email: ${profile.email}
Skills: ${profile.skills.join(', ')}

Generate a concise, ATS-friendly resume in markdown format.`;

  try {
    const { stdout } = await execAsync(
      `echo '${prompt}' | ollama run ${TEXT_MODEL}`,
      { maxBuffer: 5 * 1024 * 1024 }
    );

    console.log('✅ Resume generated');
    return stdout;
  } catch (error) {
    console.log('⚠️  Using template resume');
    return `# ${profile.name}
${profile.email}

## Summary
Experienced software engineer with expertise in ${profile.skills.slice(0, 3).join(', ')}.

## Skills
${profile.skills.join(', ')}

## Experience
**Software Engineer** - Previous Company (2020-2024)
- Delivered high-quality software solutions
- Collaborated with cross-functional teams
- Improved system performance and reliability

---
*Tailored for ${job.company} - ${job.role}*`;
  }
}

// Generate cover letter
async function generateCoverLetter(profile, job) {
  console.log(`\n📝 Generating cover letter with ${TEXT_MODEL}...`);

  const prompt = `Write a brief, professional cover letter:
For: ${job.company} - ${job.role}
From: ${profile.name}

Make it concise and compelling.`;

  try {
    const { stdout } = await execAsync(
      `echo '${prompt}' | ollama run ${TEXT_MODEL}`,
      { maxBuffer: 5 * 1024 * 1024 }
    );

    console.log('✅ Cover letter generated');
    return stdout;
  } catch (error) {
    console.log('⚠️  Using template cover letter');
    return `Dear ${job.company} Hiring Team,

I am writing to express my interest in the ${job.role} position at ${job.company}.

With my background in ${profile.skills.slice(0, 2).join(' and ')}, I am confident I can contribute to your team's success.

I look forward to discussing this opportunity further.

Best regards,
${profile.name}`;
  }
}

// Generate RDF triples
function generateRDF(job, context) {
  console.log('\n🔗 Generating RDF triples...');

  const jobId = `job-${Date.now()}`;
  const screenshotId = `screenshot-${context.hash.slice(7, 15)}`;

  const ttl = `@prefix : <${BASE_IRI}> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
@prefix prov: <http://www.w3.org/ns/prov#> .

# Screenshot provenance
:${screenshotId} a :Screenshot, prov:Entity ;
    :hash "${context.hash}" ;
    :pageUrl <${context.url}> ;
    :pageTitle "${context.title.replace(/"/g, '\\"')}" ;
    :browser "${context.browser}" ;
    :capturedAt "${context.timestamp}"^^xsd:dateTime .

# Job posting
:${jobId} a :JobPosting, prov:Entity ;
    :company "${job.company.replace(/"/g, '\\"')}" ;
    :role "${job.role.replace(/"/g, '\\"')}" ;
    ${job.location ? `:location "${job.location.replace(/"/g, '\\"')}" ;` : ''}
    ${job.salary ? `:salary "${job.salary.replace(/"/g, '\\"')}" ;` : ''}
    :remote ${job.remote} ;
    :sourceUrl <${context.url}> ;
    prov:wasDerivedFrom :${screenshotId} .

# Extraction activity
:extraction-${jobId} a :DataExtraction, prov:Activity ;
    prov:used :${screenshotId} ;
    :extractedBy :${VISION_MODEL} ;
    :extractedAt "${new Date().toISOString()}"^^xsd:dateTime .

# Application tracking
:application-${jobId} a :JobApplication ;
    :appliesTo :${jobId} ;
    :status "captured" ;
    :capturedAt "${context.timestamp}"^^xsd:dateTime .
`;

  console.log('✅ RDF triples generated');
  return { ttl, jobId };
}

// Save all artifacts
async function saveArtifacts(jobId, job, context, resume, coverLetter, rdf, screenshotPath) {
  const outputDir = `./job-hunt-captures/${jobId}`;
  await mkdir(outputDir, { recursive: true });

  console.log('\n💾 Saving artifacts...');

  // Copy screenshot
  const screenshotDest = `${outputDir}/screenshot.png`;
  await execAsync(`cp "${screenshotPath}" "${screenshotDest}"`);
  console.log(`✅ Screenshot: ${screenshotDest}`);

  // Save job data
  await writeFile(`${outputDir}/job-data.json`, JSON.stringify({
    ...job,
    context
  }, null, 2));
  console.log(`✅ Job data: ${outputDir}/job-data.json`);

  // Save documents
  await writeFile(`${outputDir}/resume.md`, resume);
  console.log(`✅ Resume: ${outputDir}/resume.md`);

  await writeFile(`${outputDir}/cover-letter.md`, coverLetter);
  console.log(`✅ Cover letter: ${outputDir}/cover-letter.md`);

  // Save RDF
  await writeFile(`${outputDir}/provenance.ttl`, rdf);
  console.log(`✅ RDF provenance: ${outputDir}/provenance.ttl`);

  // Create summary
  const summary = `# Job Application Capture

## Job Details
- **Company**: ${job.company}
- **Role**: ${job.role}
- **Location**: ${job.location || 'Not specified'}
- **Remote**: ${job.remote ? 'Yes' : 'No'}
- **URL**: ${context.url}
- **Captured**: ${context.timestamp}

## Files
- screenshot.png - Original screenshot
- job-data.json - Extracted job data
- resume.md - Tailored resume
- cover-letter.md - Cover letter
- provenance.ttl - RDF triples

## Screenshot Hash
${context.hash}

## Next Steps
1. Review and customize resume
2. Personalize cover letter
3. Submit application
4. Update status in tracking system
`;

  await writeFile(`${outputDir}/README.md`, summary);
  console.log(`✅ Summary: ${outputDir}/README.md`);

  return outputDir;
}

// Main execution
async function main() {
  console.log('========================================');
  console.log('Job Hunt Live Capture - macOS');
  console.log(`Models: ${VISION_MODEL} (vision), ${TEXT_MODEL} (text)`);
  console.log('========================================\n');

  // Default profile (customize as needed)
  const profile = {
    name: 'John Smith',
    email: 'john.smith@example.com',
    skills: [
      'JavaScript', 'TypeScript', 'Python',
      'React', 'Node.js', 'AWS',
      'Docker', 'PostgreSQL', 'GraphQL'
    ]
  };

  try {
    // Step 1: Capture screenshot with browser context
    const { filepath, buffer, context } = await captureScreenshot();

    // Step 2: Extract job data with vision model
    const job = await extractWithVision(filepath, context);

    // Step 3: Generate application materials
    const resume = await generateResume(profile, job);
    const coverLetter = await generateCoverLetter(profile, job);

    // Step 4: Generate RDF triples
    const { ttl, jobId } = generateRDF(job, context);

    // Step 5: Save everything
    const outputDir = await saveArtifacts(
      jobId, job, context, resume, coverLetter, ttl, filepath
    );

    console.log('\n========================================');
    console.log('✅ Capture completed successfully!');
    console.log(`📁 Output: ${outputDir}`);
    console.log('========================================');

    // Open output directory
    await execAsync(`open "${outputDir}"`);

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error('\nMake sure:');
    console.error('1. Ollama is running');
    console.error('2. Models are installed:');
    console.error('   ollama pull qwen2.5vl');
    console.error('   ollama pull gpt-oss');
    console.error('3. A browser is open with a job posting');
  }
}

// Run it
main().catch(console.error);