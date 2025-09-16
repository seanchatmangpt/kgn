/**
 * Resume Extraction with AI Tools - Using Zod schemas aligned with RDF ontology
 * Implements structured extraction using the ai library's tool capabilities
 */

import { generateText, tool } from 'ai';
import { ollama } from 'ollama-ai-provider-v2';
import { z } from 'zod';
import {
  PersonSchema,
  WorkExperienceSchema,
  EducationSchema,
  SkillSchema,
  CertificationSchema,
  ProjectSchema,
  ContactInfoSchema,
  personToTurtle,
  validatePerson
} from './resume-schemas.js';
import { readFile } from 'node:fs/promises';
import pdf from 'pdf-parse';

// Configuration
const TEXT_MODEL = 'gpt-oss';
const VISION_MODEL = 'qwen2.5vl';

/**
 * Extract resume data using AI tools with Zod validation
 */
export async function extractResumeWithTools(resumePath) {
  console.log('📄 Extracting resume data with AI tools...');

  // Read resume content
  let resumeText = '';

  if (resumePath.endsWith('.pdf')) {
    console.log('  Reading PDF file...');
    const dataBuffer = await readFile(resumePath);
    const pdfData = await pdf(dataBuffer);
    resumeText = pdfData.text;
  } else {
    resumeText = await readFile(resumePath, 'utf8');
  }

  console.log(`  Resume length: ${resumeText.length} characters`);

  // Extract basic information using tools
  const { toolCalls: basicInfoCalls } = await generateText({
    model: ollama(TEXT_MODEL),
    prompt: `Extract personal information from this resume:\n\n${resumeText}`,
    tools: {
      extractBasicInfo: tool({
        description: 'Extract basic personal information from resume',
        parameters: z.object({
          fullName: z.string().describe('Full name of the person'),
          headline: z.string().optional().describe('Professional headline or current title'),
          summary: z.string().optional().describe('Professional summary or objective'),
          email: z.string().email().describe('Email address'),
          phone: z.string().optional().describe('Phone number'),
          linkedIn: z.string().url().optional().describe('LinkedIn profile URL'),
          github: z.string().url().optional().describe('GitHub profile URL'),
          portfolio: z.string().url().optional().describe('Portfolio or personal website'),
          location: z.string().optional().describe('City, State or Country')
        }),
        execute: async (params) => {
          console.log('✅ Extracted basic info:', params.fullName);
          return params;
        }
      })
    }
  });

  // Extract work experience
  const { toolCalls: workExpCalls } = await generateText({
    model: ollama(TEXT_MODEL),
    prompt: `Extract all work experience from this resume. For each position include company, title, dates, and key points:\n\n${resumeText}`,
    tools: {
      extractWorkExperience: tool({
        description: 'Extract work experience entries',
        parameters: z.object({
          experiences: z.array(WorkExperienceSchema)
            .describe('Array of work experience entries')
        }),
        execute: async ({ experiences }) => {
          console.log(`✅ Extracted ${experiences.length} work experiences`);
          return experiences;
        }
      })
    }
  });

  // Extract education
  const { toolCalls: educationCalls } = await generateText({
    model: ollama(TEXT_MODEL),
    prompt: `Extract education information from this resume:\n\n${resumeText}`,
    tools: {
      extractEducation: tool({
        description: 'Extract education entries',
        parameters: z.object({
          education: z.array(EducationSchema)
            .describe('Array of education entries')
        }),
        execute: async ({ education }) => {
          console.log(`✅ Extracted ${education.length} education entries`);
          return education;
        }
      })
    }
  });

  // Extract and categorize skills
  const { toolCalls: skillsCalls } = await generateText({
    model: ollama(TEXT_MODEL),
    prompt: `Extract and categorize all skills from this resume. Categorize as Programming, Database, Cloud, DevOps, Framework, Tool, Soft Skill, Domain, or Other:\n\n${resumeText}`,
    tools: {
      extractSkills: tool({
        description: 'Extract and categorize skills',
        parameters: z.object({
          skills: z.array(SkillSchema)
            .describe('Array of categorized skills')
        }),
        execute: async ({ skills }) => {
          console.log(`✅ Extracted ${skills.length} skills`);
          return skills;
        }
      })
    }
  });

  // Extract certifications
  const { toolCalls: certCalls } = await generateText({
    model: ollama(TEXT_MODEL),
    prompt: `Extract any certifications, licenses, or credentials from this resume:\n\n${resumeText}`,
    tools: {
      extractCertifications: tool({
        description: 'Extract certifications',
        parameters: z.object({
          certifications: z.array(CertificationSchema)
            .describe('Array of certifications')
        }),
        execute: async ({ certifications }) => {
          console.log(`✅ Extracted ${certifications.length} certifications`);
          return certifications;
        }
      })
    }
  });

  // Extract projects
  const { toolCalls: projectCalls } = await generateText({
    model: ollama(TEXT_MODEL),
    prompt: `Extract notable projects from this resume:\n\n${resumeText}`,
    tools: {
      extractProjects: tool({
        description: 'Extract project information',
        parameters: z.object({
          projects: z.array(ProjectSchema)
            .describe('Array of projects')
        }),
        execute: async ({ projects }) => {
          console.log(`✅ Extracted ${projects.length} projects`);
          return projects;
        }
      })
    }
  });

  // Combine all extracted data
  const basicInfo = basicInfoCalls?.[0]?.args || {};
  const workExperience = workExpCalls?.[0]?.args?.experiences || [];
  const education = educationCalls?.[0]?.args?.education || [];
  const skills = skillsCalls?.[0]?.args?.skills || [];
  const certifications = certCalls?.[0]?.args?.certifications || [];
  const projects = projectCalls?.[0]?.args?.projects || [];

  // Build complete person object
  const person = {
    fullName: basicInfo.fullName || 'Unknown',
    headline: basicInfo.headline,
    summary: basicInfo.summary,
    contactInfo: {
      email: basicInfo.email || 'unknown@example.com',
      phone: basicInfo.phone,
      linkedIn: basicInfo.linkedIn,
      github: basicInfo.github,
      portfolio: basicInfo.portfolio,
      location: basicInfo.location
    },
    workExperience,
    education,
    skills,
    certifications,
    projects,
    languages: [],
    achievements: [],
    lastUpdated: new Date().toISOString(),
    version: '1.0'
  };

  // Validate against schema
  const validation = validatePerson(person);

  if (!validation.valid) {
    console.log('⚠️  Validation issues:', validation.errors);
    // Attempt to fix common issues
    if (!person.contactInfo.email) {
      person.contactInfo.email = 'not.provided@example.com';
    }
  }

  console.log('\n📊 Extraction Summary:');
  console.log(`  Name: ${person.fullName}`);
  console.log(`  Email: ${person.contactInfo.email}`);
  console.log(`  Work Experience: ${person.workExperience.length} positions`);
  console.log(`  Education: ${person.education.length} degrees`);
  console.log(`  Skills: ${person.skills.length}`);
  console.log(`  Certifications: ${person.certifications.length}`);
  console.log(`  Projects: ${person.projects.length}`);

  return person;
}

/**
 * Extract resume from screenshot using vision model
 */
export async function extractResumeFromScreenshot(screenshotPath) {
  console.log('🖼️  Extracting resume from screenshot with vision model...');

  const imageBuffer = await readFile(screenshotPath);
  const base64Image = imageBuffer.toString('base64');

  const { toolCalls } = await generateText({
    model: ollama(VISION_MODEL),
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: 'Extract resume information from this screenshot. Identify all text and structure it.'
          },
          {
            type: 'image',
            image: base64Image
          }
        ]
      }
    ],
    tools: {
      extractResumeData: tool({
        description: 'Extract structured resume data from image',
        parameters: PersonSchema,
        execute: async (person) => {
          console.log('✅ Extracted resume from screenshot');
          return person;
        }
      })
    }
  });

  return toolCalls?.[0]?.args || null;
}

/**
 * Match resume to job posting
 */
export async function matchResumeToJob(person, job) {
  console.log('🎯 Matching resume to job posting...');

  const { toolCalls } = await generateText({
    model: ollama(TEXT_MODEL),
    prompt: `Analyze how well this resume matches the job posting.

Resume: ${JSON.stringify(person, null, 2)}

Job: ${JSON.stringify(job, null, 2)}`,
    tools: {
      analyzeMatch: tool({
        description: 'Analyze resume-job match',
        parameters: z.object({
          overallScore: z.number().min(0).max(100)
            .describe('Overall match percentage'),
          matchedSkills: z.array(z.string())
            .describe('Skills that match the job requirements'),
          missingSkills: z.array(z.string())
            .describe('Required skills not found in resume'),
          relevantExperience: z.array(z.string())
            .describe('Relevant experience points'),
          suggestions: z.array(z.string())
            .describe('Suggestions to improve the match'),
          tailoredSummary: z.string()
            .describe('Tailored summary for this specific job')
        }),
        execute: async (analysis) => {
          console.log(`✅ Match score: ${analysis.overallScore}%`);
          return analysis;
        }
      })
    }
  });

  return toolCalls?.[0]?.args || null;
}

/**
 * Generate tailored resume
 */
export async function generateTailoredResume(person, job, matchAnalysis) {
  console.log('✍️  Generating tailored resume...');

  const { text } = await generateText({
    model: ollama(TEXT_MODEL),
    prompt: `Create a tailored version of this resume for the specific job.

Original Resume: ${JSON.stringify(person, null, 2)}

Target Job: ${JSON.stringify(job, null, 2)}

Match Analysis: ${JSON.stringify(matchAnalysis, null, 2)}

Generate a resume that:
1. Emphasizes relevant experience
2. Highlights matching skills prominently
3. Uses keywords from the job description
4. Reorders sections for maximum impact
5. Adjusts the summary to match the role

Format in markdown.`,
    maxTokens: 2000
  });

  return text;
}

/**
 * Complete pipeline: Extract, Validate, Convert to RDF
 */
export async function processResume(resumePath) {
  try {
    // Step 1: Extract with tools
    const person = await extractResumeWithTools(resumePath);

    // Step 2: Validate with Zod
    const validation = validatePerson(person);
    if (!validation.valid) {
      console.log('⚠️  Validation failed:', validation.errors);
      // Continue anyway with partial data
    }

    // Step 3: Convert to RDF
    const rdfTurtle = personToTurtle(person);

    // Step 4: Return complete package
    return {
      person: validation.valid ? validation.data : person,
      rdf: rdfTurtle,
      valid: validation.valid,
      errors: validation.errors || []
    };

  } catch (error) {
    console.error('❌ Error processing resume:', error.message);
    throw error;
  }
}

/**
 * Example usage
 */
export async function example() {
  // Process a resume
  const result = await processResume('/Users/sac/Documents/Sean Chatman Staff Engineer Resume 9-23-2024.pdf');

  console.log('\n📄 Extracted Person:');
  console.log(JSON.stringify(result.person, null, 2));

  console.log('\n🔗 RDF Representation:');
  console.log(result.rdf);

  // Match to a job
  const job = {
    company: 'TechCorp',
    role: 'Senior Software Engineer',
    requirements: ['JavaScript', 'React', 'Node.js', 'AWS']
  };

  const match = await matchResumeToJob(result.person, job);
  console.log('\n🎯 Job Match Analysis:');
  console.log(JSON.stringify(match, null, 2));

  // Generate tailored resume
  const tailored = await generateTailoredResume(result.person, job, match);
  console.log('\n✍️  Tailored Resume:');
  console.log(tailored);
}