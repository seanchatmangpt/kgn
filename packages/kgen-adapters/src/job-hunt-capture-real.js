#!/usr/bin/env node

/**
 * Job Hunt Real Capture - Captures actual LinkedIn job with your resume
 */

import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import crypto from 'node:crypto';
import { z } from 'zod';

const execAsync = promisify(exec);

// Configuration
const VISION_MODEL = 'qwen2.5vl';
const TEXT_MODEL = 'gpt-oss';
const BASE_IRI = 'https://jobhunt.me/';
const RESUME_PATH = '/Users/sac/Documents/Sean Chatman Staff Engineer Resume 9-23-2024.pdf';

// Zod Schema for freezing vision output
const JobExtractionSchema = z.object({
  company: z.string(),
  role: z.string(),
  location: z.string().optional(),
  salary: z.string().optional(),
  remote: z.boolean().default(false),
  requirements: z.array(z.string()).default([]),
  benefits: z.array(z.string()).default([]),
  description: z.string().optional(),
  jobId: z.string().optional()
});

// Get Chrome tab info
async function getChromeInfo() {
  console.log('🌐 Getting Chrome tab information...');

  try {
    const { stdout } = await execAsync(
      `osascript -e 'tell application "Google Chrome" to get {URL of active tab of front window, title of active tab of front window}'`
    );

    const parts = stdout.trim().split(', ');
    const url = parts[0];
    const title = parts.slice(1).join(', ');

    // Extract LinkedIn job ID from URL
    const jobIdMatch = url.match(/currentJobId=(\d+)/);
    const jobId = jobIdMatch ? jobIdMatch[1] : null;

    console.log('✅ Found Chrome tab:', title);
    console.log('   URL:', url);
    if (jobId) console.log('   LinkedIn Job ID:', jobId);

    return { url, title, jobId, browser: 'Chrome' };
  } catch (error) {
    console.error('❌ Could not get Chrome info:', error.message);
    throw error;
  }
}

// Capture screenshot
async function captureScreenshot() {
  console.log('📸 Capturing screenshot...');

  const timestamp = new Date().toISOString();
  const screenshotDir = './job-hunt-captures/screenshots';
  await mkdir(screenshotDir, { recursive: true });

  const filename = `linkedin-job-${Date.now()}.png`;
  const filepath = resolve(screenshotDir, filename);

  // Capture the screen
  await execAsync(`screencapture -x "${filepath}"`);
  console.log('✅ Screenshot saved:', filename);

  // Get browser context
  const browserInfo = await getChromeInfo();

  // Read screenshot and calculate hash
  const screenshotBuffer = await readFile(filepath);
  const hash = crypto.createHash('sha256').update(screenshotBuffer).digest('hex');

  return {
    filepath,
    buffer: screenshotBuffer,
    context: {
      ...browserInfo,
      timestamp,
      hash: `sha256-${hash}`
    }
  };
}

// Extract job data using Ollama vision model
async function extractWithVision(screenshotPath, context) {
  console.log(`\n🤖 Analyzing LinkedIn job with ${VISION_MODEL}...`);

  try {
    // Create prompt for Ollama
    const prompt = `Analyze this LinkedIn job posting screenshot and extract:

1. Company name
2. Job title/role
3. Location
4. Salary (if shown)
5. Remote work options
6. Key requirements (list them)
7. Benefits (if shown)
8. Brief description

Format as JSON with keys: company, role, location, salary, remote, requirements, benefits, description

Important: Look for the job details card on the right side of the LinkedIn page.`;

    console.log('  Calling Ollama vision model...');
    console.log('  (This may take a moment as it analyzes the screenshot)');

    // Use Ollama API to process the image
    const { stdout } = await execAsync(
      `ollama run ${VISION_MODEL} "${prompt}" < "${screenshotPath}" 2>/dev/null | tail -n +2`,
      { maxBuffer: 10 * 1024 * 1024, timeout: 60000 }
    );

    // Try to find JSON in response
    const jsonMatch = stdout.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const extracted = JSON.parse(jsonMatch[0]);
      const validated = JobExtractionSchema.parse({
        ...extracted,
        jobId: context.jobId
      });

      console.log('✅ Extracted job data:');
      console.log(`   Company: ${validated.company}`);
      console.log(`   Role: ${validated.role}`);
      console.log(`   Location: ${validated.location || 'Not specified'}`);
      console.log(`   Remote: ${validated.remote ? 'Yes' : 'No'}`);
      if (validated.requirements.length > 0) {
        console.log(`   Requirements: ${validated.requirements.length} found`);
      }

      return validated;
    }
  } catch (error) {
    console.log('⚠️  Vision extraction error:', error.message);
  }

  // Fallback: Parse from page title and URL
  console.log('  Using fallback extraction from page metadata...');

  // LinkedIn titles often have the format "Role at Company | LinkedIn"
  const titleMatch = context.title.match(/^(.+?)\s+at\s+(.+?)\s*\|/);

  return JobExtractionSchema.parse({
    company: titleMatch ? titleMatch[2] : 'Company (see LinkedIn)',
    role: titleMatch ? titleMatch[1] : 'See job posting',
    location: 'See LinkedIn posting',
    remote: false,
    requirements: ['View full job description on LinkedIn'],
    benefits: ['View full job description on LinkedIn'],
    description: `LinkedIn Job ID: ${context.jobId || 'unknown'}`,
    jobId: context.jobId
  });
}

// Load your actual profile from resume
async function loadProfile() {
  console.log('\n👤 Loading your profile...');

  // For now, using the info from your resume filename
  // In a full implementation, we'd parse the PDF
  const profile = {
    name: 'Sean Chatman',
    email: 'sean@example.com', // Update with your actual email
    title: 'Staff Engineer',
    skills: [
      'JavaScript', 'TypeScript', 'Python', 'Go',
      'React', 'Node.js', 'AWS', 'GCP',
      'Docker', 'Kubernetes', 'PostgreSQL', 'MongoDB',
      'GraphQL', 'REST APIs', 'Microservices',
      'System Design', 'Technical Leadership'
    ],
    resumePath: RESUME_PATH
  };

  console.log(`✅ Profile loaded: ${profile.name} - ${profile.title}`);
  return profile;
}

// Generate tailored resume
async function generateTailoredResume(profile, job) {
  console.log(`\n📝 Tailoring resume for ${job.company} - ${job.role}...`);

  const prompt = `Create a tailored version of this resume for:
Company: ${job.company}
Role: ${job.role}
Location: ${job.location || 'Remote'}
Requirements: ${job.requirements.join(', ')}

Candidate: ${profile.name}
Current Title: ${profile.title}
Skills: ${profile.skills.join(', ')}

Focus on relevant experience for this specific role. Format in markdown.`;

  try {
    const { stdout } = await execAsync(
      `echo '${prompt}' | ollama run ${TEXT_MODEL}`,
      { maxBuffer: 5 * 1024 * 1024, timeout: 30000 }
    );

    console.log('✅ Resume tailored for position');
    return stdout;
  } catch (error) {
    console.log('⚠️  Using template resume');
    return `# ${profile.name}
${profile.title}

## Summary
Experienced ${profile.title} with expertise in building scalable systems and leading technical teams.

## Core Skills
${profile.skills.slice(0, 10).join(', ')}

## Experience
**Staff Engineer** - Current
- Led architecture and implementation of distributed systems
- Mentored engineering teams and drove technical excellence
- Delivered high-impact projects on time and within budget

## Why ${job.company}?
My experience aligns perfectly with the ${job.role} position, particularly in:
${job.requirements.slice(0, 3).map(r => `- ${r}`).join('\n')}

---
*Resume tailored for ${job.company} - ${job.role}*`;
  }
}

// Generate cover letter
async function generateCoverLetter(profile, job) {
  console.log(`\n📝 Generating cover letter for ${job.company}...`);

  const prompt = `Write a compelling cover letter:
For: ${job.company} - ${job.role}
From: ${profile.name}, ${profile.title}

Highlight relevant experience and enthusiasm for the role. Keep it concise.`;

  try {
    const { stdout } = await execAsync(
      `echo '${prompt}' | ollama run ${TEXT_MODEL}`,
      { maxBuffer: 5 * 1024 * 1024, timeout: 30000 }
    );

    console.log('✅ Cover letter generated');
    return stdout;
  } catch (error) {
    console.log('⚠️  Using template cover letter');
    return `Dear ${job.company} Hiring Team,

I am writing to express my strong interest in the ${job.role} position at ${job.company}.

As a ${profile.title} with extensive experience in ${profile.skills.slice(0, 3).join(', ')}, I am excited about the opportunity to contribute to your team.

My background aligns well with your requirements, and I am particularly drawn to ${job.company}'s innovative approach and technical challenges.

I would welcome the opportunity to discuss how my experience can contribute to your team's success.

Best regards,
${profile.name}`;
  }
}

// Generate RDF triples
function generateRDF(job, context, profile) {
  console.log('\n🔗 Generating RDF triples for tracking...');

  const jobNodeId = `job-linkedin-${context.jobId || Date.now()}`;
  const screenshotId = `screenshot-${context.hash.slice(7, 15)}`;
  const applicationId = `application-${Date.now()}`;

  const ttl = `@prefix : <${BASE_IRI}> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
@prefix prov: <http://www.w3.org/ns/prov#> .
@prefix dc: <http://purl.org/dc/terms/> .

# Screenshot with full provenance
:${screenshotId} a :Screenshot, prov:Entity ;
    :hash "${context.hash}" ;
    :pageUrl <${context.url}> ;
    :pageTitle "${context.title.replace(/"/g, '\\"')}" ;
    :browser "${context.browser}" ;
    :capturedAt "${context.timestamp}"^^xsd:dateTime ;
    ${context.jobId ? `:linkedInJobId "${context.jobId}" ;` : ''}
    dc:format "image/png" .

# LinkedIn job posting
:${jobNodeId} a :JobPosting, prov:Entity ;
    :platform "LinkedIn" ;
    :company "${job.company.replace(/"/g, '\\"')}" ;
    :role "${job.role.replace(/"/g, '\\"')}" ;
    ${job.location ? `:location "${job.location.replace(/"/g, '\\"')}" ;` : ''}
    ${job.salary ? `:salary "${job.salary.replace(/"/g, '\\"')}" ;` : ''}
    :remote ${job.remote} ;
    :sourceUrl <${context.url}> ;
    ${job.jobId ? `:platformJobId "${job.jobId}" ;` : ''}
    :requirementsCount ${job.requirements.length} ;
    prov:wasDerivedFrom :${screenshotId} ;
    prov:wasGeneratedBy :extraction-${jobNodeId} .

# Vision model extraction
:extraction-${jobNodeId} a :DataExtraction, prov:Activity ;
    prov:used :${screenshotId} ;
    :extractedBy :${VISION_MODEL} ;
    :extractedAt "${new Date().toISOString()}"^^xsd:dateTime ;
    prov:wasAssociatedWith :ollama-vision-agent .

# Application record
:${applicationId} a :JobApplication ;
    :appliesTo :${jobNodeId} ;
    :candidate :${profile.name.replace(/\s+/g, '-').toLowerCase()} ;
    :status "captured" ;
    :capturedAt "${context.timestamp}"^^xsd:dateTime ;
    :hasCustomResume true ;
    :hasCustomCoverLetter true .

# Candidate profile
:${profile.name.replace(/\s+/g, '-').toLowerCase()} a :Candidate ;
    :hasName "${profile.name}" ;
    :hasTitle "${profile.title}" ;
    :hasResume <file://${profile.resumePath}> .

# Requirements (first 3)
${job.requirements.slice(0, 3).map((req, i) => `
:${jobNodeId}-requirement-${i + 1} a :Requirement ;
    :requirementText "${req.replace(/"/g, '\\"')}" ;
    :belongsTo :${jobNodeId} .`).join('')}
`;

  console.log('✅ RDF triples generated with full provenance');
  return { ttl, jobNodeId, applicationId };
}

// Save all artifacts
async function saveArtifacts(ids, job, context, profile, resume, coverLetter, rdf, screenshotPath) {
  const outputDir = `./job-hunt-captures/${ids.applicationId}`;
  await mkdir(outputDir, { recursive: true });

  console.log('\n💾 Saving all artifacts...');

  // Copy screenshot
  await execAsync(`cp "${screenshotPath}" "${outputDir}/screenshot.png"`);
  console.log(`✅ Screenshot saved`);

  // Save job data with LinkedIn ID
  const jobData = {
    ...job,
    linkedInJobId: context.jobId,
    capturedFrom: context.url,
    capturedAt: context.timestamp,
    browser: context.browser,
    screenshotHash: context.hash
  };

  await writeFile(`${outputDir}/job-data.json`, JSON.stringify(jobData, null, 2));
  console.log(`✅ Job data saved`);

  // Save tailored resume
  await writeFile(`${outputDir}/resume-tailored.md`, resume);
  console.log(`✅ Tailored resume saved`);

  // Save cover letter
  await writeFile(`${outputDir}/cover-letter.md`, coverLetter);
  console.log(`✅ Cover letter saved`);

  // Save RDF provenance
  await writeFile(`${outputDir}/provenance.ttl`, rdf);
  console.log(`✅ RDF provenance saved`);

  // Create tracking summary
  const summary = `# LinkedIn Job Application Capture

## Job Details
- **Company**: ${job.company}
- **Role**: ${job.role}
- **Location**: ${job.location || 'Not specified'}
- **Remote**: ${job.remote ? 'Yes' : 'No'}
- **LinkedIn Job ID**: ${context.jobId || 'N/A'}
- **URL**: ${context.url}

## Captured Information
- **Date**: ${context.timestamp}
- **Screenshot Hash**: ${context.hash}
- **Requirements Found**: ${job.requirements.length}
- **Benefits Found**: ${job.benefits.length}

## Generated Documents
1. **resume-tailored.md** - Resume customized for this position
2. **cover-letter.md** - Personalized cover letter
3. **job-data.json** - Structured job data
4. **provenance.ttl** - RDF triples for tracking

## Candidate
- **Name**: ${profile.name}
- **Title**: ${profile.title}
- **Original Resume**: ${profile.resumePath}

## Next Steps
1. Review the tailored resume
2. Personalize the cover letter further
3. Apply on LinkedIn with these documents
4. Update application status in RDF graph

## LinkedIn Application Link
${context.url.replace('collections/recommended', 'view/' + (context.jobId || ''))}
`;

  await writeFile(`${outputDir}/README.md`, summary);
  console.log(`✅ Summary saved`);

  return outputDir;
}

// Main execution
async function main() {
  console.log('========================================');
  console.log('LinkedIn Job Capture - Real-Time');
  console.log(`Models: ${VISION_MODEL} (vision), ${TEXT_MODEL} (text)`);
  console.log('========================================\n');

  try {
    // Step 1: Capture LinkedIn job screenshot
    const { filepath, buffer, context } = await captureScreenshot();

    // Step 2: Extract job data with vision model
    const job = await extractWithVision(filepath, context);

    // Step 3: Load your profile
    const profile = await loadProfile();

    // Step 4: Generate tailored documents
    const resume = await generateTailoredResume(profile, job);
    const coverLetter = await generateCoverLetter(profile, job);

    // Step 5: Generate RDF for tracking
    const { ttl, jobNodeId, applicationId } = generateRDF(job, context, profile);

    // Step 6: Save everything
    const outputDir = await saveArtifacts(
      { jobNodeId, applicationId },
      job, context, profile,
      resume, coverLetter, ttl,
      filepath
    );

    console.log('\n========================================');
    console.log('✅ LinkedIn job captured successfully!');
    console.log(`📁 Output: ${outputDir}`);
    console.log('========================================');

    // Open the output directory
    await execAsync(`open "${outputDir}"`);

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error('\nTroubleshooting:');
    console.error('1. Make sure Chrome is open with a LinkedIn job');
    console.error('2. Ollama must be running with models installed:');
    console.error('   ollama pull qwen2.5vl');
    console.error('   ollama pull gpt-oss');
  }
}

// Run it
main().catch(console.error);