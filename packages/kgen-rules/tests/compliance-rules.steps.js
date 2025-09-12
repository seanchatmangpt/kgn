import { Given, When, Then } from '@amiceli/vitest-cucumber'
import { expect } from 'vitest'
import { RulesEngine } from '../src/engine/index.js'

let rulesEngine
let validationResults = {}
let testArtifacts = {}

Given('the rules engine is initialized', () => {
  rulesEngine = new RulesEngine()
})

Given('compliance rules are loaded', async () => {
  await rulesEngine.loadRules([
    '../src/compliance/gdpr.n3',
    '../src/compliance/hipaa.n3',
    '../src/compliance/sox.n3'
  ])
})

Given('I have data processing artifacts', () => {
  testArtifacts.dataProcessing = {
    type: 'data-processing',
    personalData: true,
    consentMechanism: 'explicit',
    dataRetention: '2years',
    rightToErasure: true
  }
})

Given('I have healthcare-related artifacts', () => {
  testArtifacts.healthcare = {
    type: 'healthcare-system',
    patientData: true,
    encryption: 'AES-256',
    accessControls: true,
    auditLogging: true,
    minimumNecessary: true
  }
})

Given('I have financial reporting artifacts', () => {
  testArtifacts.financial = {
    type: 'financial-reporting',
    financialData: true,
    changeControls: true,
    dataIntegrity: true,
    auditTrail: true,
    signoffProcess: true
  }
})

Given('I have project management artifacts', () => {
  testArtifacts.projectManagement = {
    type: 'project-management',
    scrumTeams: [
      { size: 7, roles: ['PO', 'SM', 'developers'] },
      { size: 5, roles: ['PO', 'SM', 'developers'] }
    ],
    ceremonies: ['sprint-planning', 'daily-standups', 'sprint-review', 'retrospective'],
    scalingPattern: 'scrum-of-scrums'
  }
})

When('I validate against GDPR rules', async () => {
  validationResults.gdpr = await rulesEngine.validate(
    testArtifacts.dataProcessing,
    'gdpr'
  )
})

When('I validate against HIPAA rules', async () => {
  validationResults.hipaa = await rulesEngine.validate(
    testArtifacts.healthcare,
    'hipaa'
  )
})

When('I validate against SOX rules', async () => {
  validationResults.sox = await rulesEngine.validate(
    testArtifacts.financial,
    'sox'
  )
})

When('I validate against Scrum@Scale rules', async () => {
  validationResults.scrumAtScale = await rulesEngine.validate(
    testArtifacts.projectManagement,
    'scrum-at-scale'
  )
})

Then('privacy requirements should be checked', () => {
  expect(validationResults.gdpr).toBeDefined()
  expect(validationResults.gdpr.privacyByDesign).toBe(true)
})

Then('violations should be reported', () => {
  if (validationResults.gdpr.violations) {
    expect(Array.isArray(validationResults.gdpr.violations)).toBe(true)
  }
})

Then('patient data protection should be verified', () => {
  expect(validationResults.hipaa).toBeDefined()
  expect(validationResults.hipaa.safeguards.administrative).toBe(true)
  expect(validationResults.hipaa.safeguards.physical).toBe(true)
  expect(validationResults.hipaa.safeguards.technical).toBe(true)
})

Then('audit trails should be maintained', () => {
  expect(validationResults.hipaa.auditControls).toBe(true)
})

Then('data integrity should be ensured', () => {
  expect(validationResults.sox).toBeDefined()
  expect(validationResults.sox.dataIntegrity).toBe(true)
})

Then('change controls should be verified', () => {
  expect(validationResults.sox.changeControls).toBe(true)
})

Then('team structure should be compliant', () => {
  expect(validationResults.scrumAtScale).toBeDefined()
  expect(validationResults.scrumAtScale.teamStructure.valid).toBe(true)
})

Then('ceremonies should follow framework', () => {
  expect(validationResults.scrumAtScale.ceremonies.compliant).toBe(true)
})