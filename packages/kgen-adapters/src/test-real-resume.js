#!/usr/bin/env node

/**
 * Test resume extraction with Sean's actual resume
 */

import { processResume, extractResumeWithTools } from './resume-extractor-tools.js';
import { writeFile, mkdir } from 'node:fs/promises';

const RESUME_PATH = '/Users/sac/Documents/Sean Chatman Staff Engineer Resume 9-23-2024.pdf';

async function testResumeExtraction() {
  console.log('========================================');
  console.log('Testing Resume Extraction with Real Data');
  console.log('========================================\n');

  try {
    console.log('📄 Processing resume:', RESUME_PATH);

    // Process the resume
    const result = await processResume(RESUME_PATH);

    console.log('\n📊 Extraction Results:');
    console.log('  Valid:', result.valid);
    if (!result.valid) {
      console.log('  Errors:', result.errors);
    }

    console.log('\n👤 Extracted Person:');
    console.log('  Name:', result.person.fullName);
    console.log('  Email:', result.person.contactInfo.email);
    console.log('  Headline:', result.person.headline);
    console.log('  Work Experience:', result.person.workExperience.length, 'positions');
    console.log('  Education:', result.person.education.length, 'degrees');
    console.log('  Skills:', result.person.skills.length);
    console.log('  Certifications:', result.person.certifications.length);
    console.log('  Projects:', result.person.projects.length);

    // Save outputs
    const outputDir = './resume-extraction-output';
    await mkdir(outputDir, { recursive: true });

    // Save JSON
    await writeFile(
      `${outputDir}/sean-chatman-extracted.json`,
      JSON.stringify(result.person, null, 2)
    );
    console.log('\n💾 Saved JSON to:', `${outputDir}/sean-chatman-extracted.json`);

    // Save RDF
    await writeFile(
      `${outputDir}/sean-chatman.ttl`,
      result.rdf
    );
    console.log('💾 Saved RDF to:', `${outputDir}/sean-chatman.ttl`);

    // Show sample of work experience
    if (result.person.workExperience.length > 0) {
      console.log('\n💼 Sample Work Experience:');
      const exp = result.person.workExperience[0];
      console.log('  Title:', exp.jobTitle);
      console.log('  Company:', exp.company);
      console.log('  Period:', exp.startDate, 'to', exp.endDate || 'current');
      if (exp.responsibilities.length > 0) {
        console.log('  Responsibilities:', exp.responsibilities.slice(0, 2));
      }
    }

    // Show sample skills
    if (result.person.skills.length > 0) {
      console.log('\n🛠️  Sample Skills:');
      result.person.skills.slice(0, 5).forEach(skill => {
        console.log(`  ${skill.skillName} (${skill.skillCategory}) - ${skill.skillLevel || 'N/A'}`);
      });
    }

    // Show RDF snippet
    console.log('\n🔗 RDF Preview (first 20 lines):');
    const rdfLines = result.rdf.split('\n').slice(0, 20);
    rdfLines.forEach(line => console.log('  ' + line));

    console.log('\n========================================');
    console.log('✅ Resume extraction completed successfully!');
    console.log('========================================');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error('\nStack:', error.stack);
    console.error('\nTroubleshooting:');
    console.error('1. Make sure Ollama is running');
    console.error('2. Install required models:');
    console.error('   ollama pull gpt-oss');
    console.error('3. Install pdf-parse dependency:');
    console.error('   npm install pdf-parse');
  }
}

testResumeExtraction().catch(console.error);