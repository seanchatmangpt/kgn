/**
 * Resume Zod Schemas - Aligned with resume.owl ontology
 * These schemas ensure data consistency between extraction, validation, and RDF storage
 */

import { z } from 'zod';

// =========================
// Contact Information Schema
// =========================
export const ContactInfoSchema = z.object({
  email: z.string().email().describe('Primary email address'),
  phone: z.string().optional().describe('Phone number'),
  linkedIn: z.string().url().optional().describe('LinkedIn profile URL'),
  github: z.string().url().optional().describe('GitHub profile URL'),
  portfolio: z.string().url().optional().describe('Portfolio website'),
  location: z.string().optional().describe('City, State or Country')
});

// =========================
// Work Experience Schema
// =========================
export const WorkExperienceSchema = z.object({
  jobTitle: z.string().describe('Job title or role'),
  company: z.string().describe('Company or organization name'),
  companyUrl: z.string().url().optional().describe('Company website'),
  startDate: z.string().describe('Start date (YYYY-MM or YYYY-MM-DD)'),
  endDate: z.string().nullable().describe('End date or null if current'),
  isCurrent: z.boolean().default(false).describe('Currently working here'),
  location: z.string().optional().describe('Job location'),
  jobDescription: z.string().optional().describe('Role description'),
  responsibilities: z.array(z.string()).default([]).describe('Key responsibilities'),
  achievements: z.array(z.string()).default([]).describe('Notable achievements'),
  technologies: z.array(z.string()).default([]).describe('Technologies used')
});

// =========================
// Education Schema
// =========================
export const EducationSchema = z.object({
  institution: z.string().describe('School or university name'),
  degree: z.string().describe('Degree type (BS, MS, PhD, etc.)'),
  fieldOfStudy: z.string().describe('Major or field of study'),
  startDate: z.string().optional().describe('Start date'),
  endDate: z.string().optional().describe('End date or expected graduation'),
  gpa: z.number().min(0).max(4.0).optional().describe('Grade point average'),
  honors: z.array(z.string()).default([]).describe('Honors and awards'),
  coursework: z.array(z.string()).default([]).describe('Relevant coursework')
});

// =========================
// Skill Schema
// =========================
export const SkillSchema = z.object({
  skillName: z.string().describe('Name of the skill'),
  skillLevel: z.enum(['Beginner', 'Intermediate', 'Advanced', 'Expert']).optional()
    .describe('Proficiency level'),
  yearsOfExperience: z.number().min(0).optional().describe('Years of experience'),
  skillCategory: z.enum([
    'Programming',
    'Database',
    'Cloud',
    'DevOps',
    'Framework',
    'Tool',
    'Soft Skill',
    'Domain',
    'Other'
  ]).describe('Category of skill')
});

// =========================
// Certification Schema
// =========================
export const CertificationSchema = z.object({
  certificationName: z.string().describe('Name of certification'),
  issuingOrganization: z.string().describe('Issuing organization'),
  issueDate: z.string().describe('Issue date (YYYY-MM)'),
  expirationDate: z.string().nullable().describe('Expiration date or null if no expiry'),
  credentialId: z.string().optional().describe('Credential ID or number'),
  credentialUrl: z.string().url().optional().describe('Verification URL')
});

// =========================
// Project Schema
// =========================
export const ProjectSchema = z.object({
  projectName: z.string().describe('Project name'),
  projectDescription: z.string().describe('Project description'),
  projectUrl: z.string().url().optional().describe('Project URL or repository'),
  projectRole: z.string().describe('Your role in the project'),
  startDate: z.string().optional().describe('Project start date'),
  endDate: z.string().optional().describe('Project end date'),
  projectTechnologies: z.array(z.string()).default([]).describe('Technologies used'),
  outcomes: z.array(z.string()).default([]).describe('Project outcomes or impact')
});

// =========================
// Language Schema
// =========================
export const LanguageSchema = z.object({
  languageName: z.string().describe('Language name'),
  proficiencyLevel: z.enum(['Native', 'Fluent', 'Professional', 'Limited'])
    .describe('Proficiency level')
});

// =========================
// Achievement Schema
// =========================
export const AchievementSchema = z.object({
  title: z.string().describe('Achievement title'),
  description: z.string().describe('Achievement description'),
  date: z.string().optional().describe('Date achieved'),
  issuer: z.string().optional().describe('Issuing organization')
});

// =========================
// Complete Person/Resume Schema
// =========================
export const PersonSchema = z.object({
  // Basic Information
  fullName: z.string().describe('Full name'),
  headline: z.string().optional().describe('Professional headline or title'),
  summary: z.string().optional().describe('Professional summary or bio'),

  // Contact Information
  contactInfo: ContactInfoSchema.describe('Contact details'),

  // Professional Experience
  workExperience: z.array(WorkExperienceSchema).default([])
    .describe('Work experience history'),

  // Education
  education: z.array(EducationSchema).default([])
    .describe('Educational background'),

  // Skills
  skills: z.array(SkillSchema).default([])
    .describe('Professional skills'),

  // Certifications
  certifications: z.array(CertificationSchema).default([])
    .describe('Professional certifications'),

  // Projects
  projects: z.array(ProjectSchema).default([])
    .describe('Notable projects'),

  // Languages
  languages: z.array(LanguageSchema).default([])
    .describe('Language proficiencies'),

  // Achievements
  achievements: z.array(AchievementSchema).default([])
    .describe('Awards and achievements'),

  // Metadata
  lastUpdated: z.string().optional().describe('Last update timestamp'),
  version: z.string().default('1.0').describe('Resume version')
});

// =========================
// Extraction Tools Schema (for AI tools)
// =========================
export const ResumeExtractionToolsSchema = z.object({
  extractBasicInfo: z.object({
    description: z.literal('Extract basic personal information from resume'),
    inputSchema: z.object({
      resumeText: z.string().describe('Raw resume text or PDF content')
    }),
    outputSchema: z.object({
      fullName: z.string(),
      headline: z.string().optional(),
      summary: z.string().optional(),
      contactInfo: ContactInfoSchema
    })
  }),

  extractWorkExperience: z.object({
    description: z.literal('Extract work experience from resume'),
    inputSchema: z.object({
      resumeText: z.string().describe('Raw resume text or PDF content')
    }),
    outputSchema: z.object({
      workExperience: z.array(WorkExperienceSchema)
    })
  }),

  extractEducation: z.object({
    description: z.literal('Extract education information from resume'),
    inputSchema: z.object({
      resumeText: z.string().describe('Raw resume text or PDF content')
    }),
    outputSchema: z.object({
      education: z.array(EducationSchema)
    })
  }),

  extractSkills: z.object({
    description: z.literal('Extract and categorize skills from resume'),
    inputSchema: z.object({
      resumeText: z.string().describe('Raw resume text or PDF content')
    }),
    outputSchema: z.object({
      skills: z.array(SkillSchema)
    })
  }),

  extractCertifications: z.object({
    description: z.literal('Extract certifications from resume'),
    inputSchema: z.object({
      resumeText: z.string().describe('Raw resume text or PDF content')
    }),
    outputSchema: z.object({
      certifications: z.array(CertificationSchema)
    })
  }),

  extractProjects: z.object({
    description: z.literal('Extract project information from resume'),
    inputSchema: z.object({
      resumeText: z.string().describe('Raw resume text or PDF content')
    }),
    outputSchema: z.object({
      projects: z.array(ProjectSchema)
    })
  })
});

// =========================
// RDF Conversion Functions
// =========================

/**
 * Convert Person schema to RDF Turtle
 */
export function personToTurtle(person, baseIRI = 'https://jobhunt.me/resume#') {
  const personId = person.fullName.toLowerCase().replace(/\s+/g, '-');
  const timestamp = new Date().toISOString();

  let ttl = `@prefix : <${baseIRI}> .
@prefix schema: <http://schema.org/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

:${personId} a :Person, schema:Person ;
    :fullName "${person.fullName}" ;
    ${person.headline ? `:headline "${person.headline}" ;` : ''}
    ${person.summary ? `:summary "${person.summary.replace(/"/g, '\\"')}" ;` : ''}
    :email "${person.contactInfo.email}" ;
    ${person.contactInfo.phone ? `:phone "${person.contactInfo.phone}" ;` : ''}
    ${person.contactInfo.linkedIn ? `:linkedIn <${person.contactInfo.linkedIn}> ;` : ''}
    ${person.contactInfo.github ? `:github <${person.contactInfo.github}> ;` : ''}
    ${person.contactInfo.location ? `:location "${person.contactInfo.location}" ;` : ''}
    :lastUpdated "${person.lastUpdated || timestamp}"^^xsd:dateTime .\n\n`;

  // Add work experience
  person.workExperience.forEach((exp, i) => {
    const expId = `${personId}-work-${i + 1}`;
    ttl += `:${expId} a :WorkExperience ;\n`;
    ttl += `    :belongsTo :${personId} ;\n`;
    ttl += `    :jobTitle "${exp.jobTitle}" ;\n`;
    ttl += `    :company "${exp.company}" ;\n`;
    ttl += `    :startDate "${exp.startDate}"^^xsd:date ;\n`;
    if (exp.endDate) {
      ttl += `    :endDate "${exp.endDate}"^^xsd:date ;\n`;
    }
    ttl += `    :isCurrent ${exp.isCurrent} .\n\n`;
  });

  // Add education
  person.education.forEach((edu, i) => {
    const eduId = `${personId}-education-${i + 1}`;
    ttl += `:${eduId} a :Education ;\n`;
    ttl += `    :belongsTo :${personId} ;\n`;
    ttl += `    :institution "${edu.institution}" ;\n`;
    ttl += `    :degree "${edu.degree}" ;\n`;
    ttl += `    :fieldOfStudy "${edu.fieldOfStudy}" .\n\n`;
  });

  // Add skills
  person.skills.forEach((skill, i) => {
    const skillId = `${personId}-skill-${i + 1}`;
    ttl += `:${skillId} a :Skill ;\n`;
    ttl += `    :belongsTo :${personId} ;\n`;
    ttl += `    :skillName "${skill.skillName}" ;\n`;
    ttl += `    :skillCategory "${skill.skillCategory}" `;
    if (skill.skillLevel) {
      ttl += `;\n    :skillLevel "${skill.skillLevel}"`;
    }
    ttl += ` .\n\n`;
  });

  return ttl;
}

/**
 * Validate person data against SHACL shapes
 */
export function validatePerson(person) {
  try {
    const validated = PersonSchema.parse(person);
    return { valid: true, data: validated };
  } catch (error) {
    return { valid: false, errors: error.errors };
  }
}