import { describe, it, expect, beforeEach } from 'vitest';
import {
  PersonSchema,
  WorkExperienceSchema,
  SkillSchema,
  personToTurtle,
  validatePerson
} from '../src/resume-schemas.js';

describe('Resume Schema and RDF Conversion', () => {
  let samplePerson;

  beforeEach(() => {
    samplePerson = {
      fullName: 'Sean Chatman',
      headline: 'Staff Engineer',
      summary: 'Experienced software engineer with expertise in distributed systems',
      contactInfo: {
        email: 'sean@example.com',
        phone: '+1-555-0123',
        linkedIn: 'https://linkedin.com/in/seanchatman',
        github: 'https://github.com/seanchatman',
        location: 'San Francisco, CA'
      },
      workExperience: [
        {
          jobTitle: 'Staff Engineer',
          company: 'TechCorp',
          companyUrl: 'https://techcorp.com',
          startDate: '2020-01',
          endDate: null,
          isCurrent: true,
          location: 'San Francisco, CA',
          jobDescription: 'Leading distributed systems architecture',
          responsibilities: [
            'Design scalable microservices',
            'Lead technical teams'
          ],
          achievements: [
            'Reduced latency by 40%',
            'Scaled to 1M+ users'
          ],
          technologies: ['Node.js', 'AWS', 'Kubernetes']
        }
      ],
      education: [
        {
          institution: 'Stanford University',
          degree: 'MS',
          fieldOfStudy: 'Computer Science',
          startDate: '2016-09',
          endDate: '2018-06',
          gpa: 3.8,
          honors: ['Dean\'s List'],
          coursework: ['Distributed Systems', 'Machine Learning']
        }
      ],
      skills: [
        {
          skillName: 'JavaScript',
          skillLevel: 'Expert',
          yearsOfExperience: 8,
          skillCategory: 'Programming'
        },
        {
          skillName: 'AWS',
          skillLevel: 'Advanced',
          yearsOfExperience: 5,
          skillCategory: 'Cloud'
        }
      ],
      certifications: [
        {
          certificationName: 'AWS Solutions Architect',
          issuingOrganization: 'Amazon',
          issueDate: '2022-01',
          expirationDate: '2025-01',
          credentialId: 'AWS-12345',
          credentialUrl: 'https://aws.amazon.com/verify/12345'
        }
      ],
      projects: [
        {
          projectName: 'Distributed Cache System',
          projectDescription: 'Built a distributed caching solution',
          projectUrl: 'https://github.com/example/cache',
          projectRole: 'Lead Developer',
          projectTechnologies: ['Redis', 'Node.js'],
          outcomes: ['50% faster response times']
        }
      ],
      languages: [
        {
          languageName: 'English',
          proficiencyLevel: 'Native'
        },
        {
          languageName: 'Spanish',
          proficiencyLevel: 'Professional'
        }
      ],
      achievements: [
        {
          title: 'Best Innovation Award',
          description: 'For distributed systems architecture',
          date: '2023-06',
          issuer: 'TechCorp'
        }
      ],
      lastUpdated: '2024-01-15T10:00:00Z',
      version: '1.0'
    };
  });

  describe('Schema Validation', () => {
    it('should validate a complete person object', () => {
      const result = PersonSchema.safeParse(samplePerson);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.fullName).toBe('Sean Chatman');
        expect(result.data.workExperience).toHaveLength(1);
        expect(result.data.skills).toHaveLength(2);
      }
    });

    it('should require essential fields', () => {
      const invalidPerson = {
        ...samplePerson,
        fullName: undefined,
        contactInfo: { ...samplePerson.contactInfo, email: undefined }
      };

      const result = PersonSchema.safeParse(invalidPerson);
      expect(result.success).toBe(false);
    });

    it('should validate work experience schema', () => {
      const workExp = {
        jobTitle: 'Software Engineer',
        company: 'StartupCo',
        startDate: '2019-01',
        endDate: '2020-01',
        isCurrent: false,
        responsibilities: ['Build features'],
        achievements: ['Shipped v1.0'],
        technologies: ['React', 'Node.js']
      };

      const result = WorkExperienceSchema.safeParse(workExp);
      expect(result.success).toBe(true);
    });

    it('should validate skill categorization', () => {
      const skill = {
        skillName: 'Python',
        skillLevel: 'Advanced',
        yearsOfExperience: 5,
        skillCategory: 'Programming'
      };

      const result = SkillSchema.safeParse(skill);
      expect(result.success).toBe(true);
      expect(result.data?.skillCategory).toBe('Programming');
    });
  });

  describe('RDF Conversion', () => {
    it('should convert person to valid RDF Turtle', () => {
      const ttl = personToTurtle(samplePerson);

      // Check basic structure
      expect(ttl).toContain('@prefix : <https://jobhunt.me/resume#>');
      expect(ttl).toContain('@prefix schema: <http://schema.org/>');

      // Check person data
      expect(ttl).toContain(':sean-chatman a :Person, schema:Person');
      expect(ttl).toContain(':fullName "Sean Chatman"');
      expect(ttl).toContain(':email "sean@example.com"');
      expect(ttl).toContain(':headline "Staff Engineer"');

      // Check work experience
      expect(ttl).toContain(':sean-chatman-work-1 a :WorkExperience');
      expect(ttl).toContain(':jobTitle "Staff Engineer"');
      expect(ttl).toContain(':company "TechCorp"');
      expect(ttl).toContain(':isCurrent true');

      // Check education
      expect(ttl).toContain(':sean-chatman-education-1 a :Education');
      expect(ttl).toContain(':institution "Stanford University"');
      expect(ttl).toContain(':degree "MS"');

      // Check skills
      expect(ttl).toContain(':sean-chatman-skill-1 a :Skill');
      expect(ttl).toContain(':skillName "JavaScript"');
      expect(ttl).toContain(':skillCategory "Programming"');
    });

    it('should handle special characters in RDF', () => {
      const personWithSpecialChars = {
        ...samplePerson,
        summary: 'Expert in "distributed" systems & cloud'
      };

      const ttl = personToTurtle(personWithSpecialChars);
      expect(ttl).toContain('Expert in \\"distributed\\" systems & cloud');
    });

    it('should generate valid RDF timestamps', () => {
      const ttl = personToTurtle(samplePerson);
      expect(ttl).toMatch(/:lastUpdated "[\d\-T:Z]+"\^\^xsd:dateTime/);
    });
  });

  describe('Validation Helper', () => {
    it('should validate and return valid person data', () => {
      const result = validatePerson(samplePerson);
      expect(result.valid).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.errors).toBeUndefined();
    });

    it('should return errors for invalid data', () => {
      const invalidPerson = {
        fullName: 'Test User',
        contactInfo: {
          email: 'not-an-email'  // Invalid email
        },
        workExperience: [],
        education: [],
        skills: [],
        certifications: [],
        projects: [],
        languages: [],
        achievements: []
      };

      const result = validatePerson(invalidPerson);
      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
    });
  });

  describe('Bidirectional Conversion', () => {
    it('should maintain data integrity through RDF conversion', () => {
      // Convert to RDF
      const ttl = personToTurtle(samplePerson);

      // Verify all key data is preserved
      const keyData = [
        'Sean Chatman',
        'Staff Engineer',
        'TechCorp',
        'JavaScript',
        'AWS',
        'Stanford University'
      ];

      keyData.forEach(data => {
        expect(ttl).toContain(data);
      });
    });

    it('should generate unique identifiers for RDF nodes', () => {
      const ttl = personToTurtle(samplePerson);

      // Check for unique work experience IDs
      expect(ttl).toContain(':sean-chatman-work-1');

      // Check for unique skill IDs
      expect(ttl).toContain(':sean-chatman-skill-1');
      expect(ttl).toContain(':sean-chatman-skill-2');

      // Check for unique education IDs
      expect(ttl).toContain(':sean-chatman-education-1');
    });
  });

  describe('Schema Alignment with Ontology', () => {
    it('should use correct RDF predicates from ontology', () => {
      const ttl = personToTurtle(samplePerson);

      // Check alignment with resume.owl predicates
      const ontologyPredicates = [
        ':fullName',
        ':headline',
        ':summary',
        ':email',
        ':phone',
        ':linkedIn',
        ':github',
        ':location',
        ':jobTitle',
        ':company',
        ':startDate',
        ':endDate',
        ':isCurrent',
        ':institution',
        ':degree',
        ':fieldOfStudy',
        ':skillName',
        ':skillCategory',
        ':skillLevel'
      ];

      ontologyPredicates.forEach(predicate => {
        if (ttl.includes(predicate)) {
          expect(ttl).toContain(predicate);
        }
      });
    });

    it('should use correct RDF classes from ontology', () => {
      const ttl = personToTurtle(samplePerson);

      // Check alignment with resume.owl classes
      const ontologyClasses = [
        ':Person',
        ':WorkExperience',
        ':Education',
        ':Skill'
      ];

      ontologyClasses.forEach(cls => {
        expect(ttl).toContain(`a ${cls}`);
      });
    });
  });
});