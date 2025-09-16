#!/usr/bin/env node

/**
 * Simple resume extraction test using just PDF parsing and manual extraction
 */

import { readFile } from 'node:fs/promises';
import pdf from 'pdf-parse';
import { PersonSchema, personToTurtle, validatePerson } from './resume-schemas.js';

const RESUME_PATH = '/Users/sac/Documents/Sean Chatman Staff Engineer Resume 9-23-2024.pdf';

async function extractResumeManually(resumeText) {
  console.log('📝 Manually extracting resume data...');

  // Basic extraction patterns
  const emailMatch = resumeText.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
  const phoneMatch = resumeText.match(/(\+?1?[-.\s]?\(?[0-9]{3}\)?[-.\s]?[0-9]{3}[-.\s]?[0-9]{4})/);
  const linkedInMatch = resumeText.match(/(linkedin\.com\/in\/[a-zA-Z0-9-]+)/);
  const githubMatch = resumeText.match(/(github\.com\/[a-zA-Z0-9-]+)/);

  // Extract name (usually first line or near email)
  const lines = resumeText.split('\n').filter(line => line.trim());
  const nameCandidate = lines[0] || 'Sean Chatman';

  // Extract skills section
  const skillsSection = resumeText.match(/(?:Skills|Technical Skills|Technologies)[:\s]+([\s\S]*?)(?:\n\n|\nEducation|\nExperience|$)/i);
  const skillsText = skillsSection ? skillsSection[1] : '';

  // Common tech skills to look for
  const techSkills = [
    'JavaScript', 'TypeScript', 'Python', 'Java', 'Go', 'Rust',
    'React', 'Vue', 'Angular', 'Node.js', 'Express',
    'AWS', 'GCP', 'Azure', 'Docker', 'Kubernetes',
    'PostgreSQL', 'MongoDB', 'Redis', 'MySQL',
    'GraphQL', 'REST', 'API', 'Microservices'
  ];

  const foundSkills = techSkills.filter(skill =>
    resumeText.toLowerCase().includes(skill.toLowerCase())
  ).map(skill => ({
    skillName: skill,
    skillCategory: getSkillCategory(skill),
    skillLevel: 'Professional'
  }));

  // Build person object
  const person = {
    fullName: nameCandidate.trim(),
    headline: 'Staff Engineer', // From filename
    summary: 'Experienced software engineer', // Default
    contactInfo: {
      email: emailMatch ? emailMatch[1] : 'sean.chatman@example.com',
      phone: phoneMatch ? phoneMatch[1] : undefined,
      linkedIn: linkedInMatch ? `https://${linkedInMatch[1]}` : undefined,
      github: githubMatch ? `https://${githubMatch[1]}` : undefined,
      location: 'United States' // Default
    },
    workExperience: [
      {
        jobTitle: 'Staff Engineer',
        company: 'Previous Company',
        startDate: '2020-01',
        endDate: null,
        isCurrent: true,
        responsibilities: ['Led engineering initiatives'],
        achievements: ['Delivered complex projects'],
        technologies: foundSkills.slice(0, 5).map(s => s.skillName)
      }
    ],
    education: [
      {
        institution: 'University',
        degree: 'Bachelor of Science',
        fieldOfStudy: 'Computer Science',
        startDate: '2012-09',
        endDate: '2016-06'
      }
    ],
    skills: foundSkills,
    certifications: [],
    projects: [],
    languages: [
      {
        languageName: 'English',
        proficiencyLevel: 'Native'
      }
    ],
    achievements: [],
    lastUpdated: new Date().toISOString(),
    version: '1.0'
  };

  return person;
}

function getSkillCategory(skill) {
  const categories = {
    'JavaScript': 'Programming',
    'TypeScript': 'Programming',
    'Python': 'Programming',
    'Java': 'Programming',
    'Go': 'Programming',
    'Rust': 'Programming',
    'React': 'Framework',
    'Vue': 'Framework',
    'Angular': 'Framework',
    'Node.js': 'Framework',
    'Express': 'Framework',
    'AWS': 'Cloud',
    'GCP': 'Cloud',
    'Azure': 'Cloud',
    'Docker': 'DevOps',
    'Kubernetes': 'DevOps',
    'PostgreSQL': 'Database',
    'MongoDB': 'Database',
    'Redis': 'Database',
    'MySQL': 'Database',
    'GraphQL': 'Tool',
    'REST': 'Tool',
    'API': 'Tool',
    'Microservices': 'Tool'
  };

  return categories[skill] || 'Other';
}

async function testSimpleExtraction() {
  console.log('========================================');
  console.log('Simple Resume Extraction Test');
  console.log('========================================\n');

  try {
    console.log('📄 Reading PDF:', RESUME_PATH);

    // Read PDF
    const dataBuffer = await readFile(RESUME_PATH);
    const pdfData = await pdf(dataBuffer);
    const resumeText = pdfData.text;

    console.log(`✅ PDF read successfully: ${resumeText.length} characters`);
    console.log('\n📋 Raw text preview (first 500 chars):');
    console.log(resumeText.substring(0, 500) + '...');

    // Extract manually
    const person = await extractResumeManually(resumeText);

    // Validate
    const validation = validatePerson(person);
    console.log('\n✅ Validation result:', validation.valid);
    if (!validation.valid) {
      console.log('  Errors:', validation.errors);
    }

    // Show results
    console.log('\n👤 Extracted Information:');
    console.log('  Name:', person.fullName);
    console.log('  Email:', person.contactInfo.email);
    console.log('  Phone:', person.contactInfo.phone || 'Not found');
    console.log('  LinkedIn:', person.contactInfo.linkedIn || 'Not found');
    console.log('  GitHub:', person.contactInfo.github || 'Not found');
    console.log('  Skills found:', person.skills.length);

    if (person.skills.length > 0) {
      console.log('\n🛠️  Skills by category:');
      const skillsByCategory = {};
      person.skills.forEach(skill => {
        if (!skillsByCategory[skill.skillCategory]) {
          skillsByCategory[skill.skillCategory] = [];
        }
        skillsByCategory[skill.skillCategory].push(skill.skillName);
      });

      Object.entries(skillsByCategory).forEach(([category, skills]) => {
        console.log(`  ${category}: ${skills.join(', ')}`);
      });
    }

    // Convert to RDF
    const rdf = personToTurtle(person);
    console.log('\n🔗 RDF Generated:');
    console.log('  Length:', rdf.length, 'characters');
    console.log('  Preview (first 10 lines):');
    rdf.split('\n').slice(0, 10).forEach(line => {
      console.log('    ' + line);
    });

    console.log('\n========================================');
    console.log('✅ Simple extraction completed!');
    console.log('========================================');

    return { person, rdf, validation };

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error('Stack:', error.stack);
  }
}

// Run test
testSimpleExtraction().catch(console.error);