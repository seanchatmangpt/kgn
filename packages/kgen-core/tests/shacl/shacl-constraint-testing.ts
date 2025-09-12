/**
 * SHACL Constraint Testing Framework
 * 
 * Comprehensive testing framework for SHACL constraint validation.
 * Tests all standard SHACL constraints with edge cases and performance validation.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SHACLValidationEngine, SHACLValidator } from '../../src/shacl';
import { Store, Parser, DataFactory } from 'n3';
import { performance } from 'node:perf_hooks';

// Test harness for constraint validation
export class SHACLConstraintTester {
  private engine: SHACLValidationEngine;
  private validator: SHACLValidator;
  
  constructor() {
    this.engine = new SHACLValidationEngine({
      timeout: 10000,
      includeDetails: true,
      includeTrace: true
    });
    
    this.validator = new SHACLValidator({
      strictMode: true,
      detailedReports: true,
      includeWarnings: true
    });
  }

  async initialize(): Promise<void> {
    await this.validator.initialize();
  }

  /**
   * Test a specific SHACL constraint
   */
  async testConstraint(config: {
    constraintType: string;
    constraintValue: any;
    testData: Array<{
      description: string;
      data: string;
      expectedResult: 'valid' | 'invalid';
      expectedViolations?: number;
      expectedMessage?: string;
    }>;
  }): Promise<void> {
    const shapesGraph = this.generateConstraintShape(config.constraintType, config.constraintValue);
    await this.engine.initialize(shapesGraph);

    for (const testCase of config.testData) {
      const result = await this.engine.validate(testCase.data);
      
      if (testCase.expectedResult === 'valid') {
        expect(result.conforms, `${testCase.description} should be valid`).toBe(true);
        expect(result.violations, `${testCase.description} should have no violations`).toHaveLength(0);
      } else {
        expect(result.conforms, `${testCase.description} should be invalid`).toBe(false);
        
        if (testCase.expectedViolations) {
          expect(result.violations, `${testCase.description} violation count`).toHaveLength(testCase.expectedViolations);
        }
        
        if (testCase.expectedMessage) {
          expect(result.violations[0]?.message, `${testCase.description} error message`).toContain(testCase.expectedMessage);
        }
      }
    }
  }

  /**
   * Generate SHACL shape for testing a specific constraint
   */
  private generateConstraintShape(constraintType: string, constraintValue: any): string {
    let valueString = '';
    
    if (typeof constraintValue === 'string') {
      valueString = `"${constraintValue}"`;
    } else if (typeof constraintValue === 'number') {
      valueString = constraintValue.toString();
    } else if (constraintValue.startsWith('http://')) {
      valueString = `<${constraintValue}>`;
    } else if (Array.isArray(constraintValue)) {
      valueString = `( ${constraintValue.map(v => `"${v}"`).join(' ')} )`;
    } else {
      valueString = constraintValue.toString();
    }

    return `
      @prefix sh: <http://www.w3.org/ns/shacl#> .
      @prefix ex: <http://example.org/> .
      @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

      ex:TestShape a sh:NodeShape ;
        sh:targetClass ex:TestClass ;
        sh:property [
          sh:path ex:testProperty ;
          sh:${constraintType} ${valueString} ;
        ] .
    `;
  }

  /**
   * Performance test for constraint validation
   */
  async performanceTest(constraintType: string, dataSize: number): Promise<{
    validationTime: number;
    throughput: number;
    memoryUsage: number;
  }> {
    const shapesGraph = this.generateConstraintShape(constraintType, 'test-value');
    await this.engine.initialize(shapesGraph);

    // Generate large test dataset
    const testData = this.generateLargeTestData(dataSize);
    
    const memoryBefore = process.memoryUsage().heapUsed;
    const startTime = performance.now();
    
    const result = await this.engine.validate(testData);
    
    const endTime = performance.now();
    const memoryAfter = process.memoryUsage().heapUsed;
    
    return {
      validationTime: endTime - startTime,
      throughput: dataSize / ((endTime - startTime) / 1000), // items per second
      memoryUsage: memoryAfter - memoryBefore
    };
  }

  private generateLargeTestData(size: number): string {
    const items = Array.from({ length: size }, (_, i) => `
      ex:item${i} a ex:TestClass ;
        ex:testProperty "value${i}" .
    `).join('');

    return `
      @prefix ex: <http://example.org/> .
      ${items}
    `;
  }
}

// Comprehensive constraint tests
describe('SHACL Constraint Testing Framework', () => {
  let tester: SHACLConstraintTester;

  beforeEach(async () => {
    tester = new SHACLConstraintTester();
    await tester.initialize();
  });

  describe('Cardinality Constraints', () => {
    it('should validate minCount constraints', async () => {
      await tester.testConstraint({
        constraintType: 'minCount',
        constraintValue: 2,
        testData: [
          {
            description: 'Valid: exactly 2 values',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "value1", "value2" .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Valid: more than 2 values',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "value1", "value2", "value3" .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Invalid: only 1 value',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "value1" .
            `,
            expectedResult: 'invalid',
            expectedViolations: 1,
            expectedMessage: 'at least'
          },
          {
            description: 'Invalid: no values',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass .
            `,
            expectedResult: 'invalid',
            expectedViolations: 1
          }
        ]
      });
    });

    it('should validate maxCount constraints', async () => {
      await tester.testConstraint({
        constraintType: 'maxCount',
        constraintValue: 1,
        testData: [
          {
            description: 'Valid: exactly 1 value',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "value1" .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Valid: no values',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Invalid: 2 values',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "value1", "value2" .
            `,
            expectedResult: 'invalid',
            expectedViolations: 1,
            expectedMessage: 'at most'
          }
        ]
      });
    });
  });

  describe('Datatype Constraints', () => {
    it('should validate string datatype', async () => {
      await tester.testConstraint({
        constraintType: 'datatype',
        constraintValue: 'xsd:string',
        testData: [
          {
            description: 'Valid: string literal',
            data: `
              @prefix ex: <http://example.org/> .
              @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
              ex:test a ex:TestClass ;
                ex:testProperty "hello world" .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Invalid: integer literal',
            data: `
              @prefix ex: <http://example.org/> .
              @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
              ex:test a ex:TestClass ;
                ex:testProperty "42"^^xsd:integer .
            `,
            expectedResult: 'invalid',
            expectedViolations: 1
          }
        ]
      });
    });

    it('should validate integer datatype', async () => {
      await tester.testConstraint({
        constraintType: 'datatype',
        constraintValue: 'xsd:integer',
        testData: [
          {
            description: 'Valid: integer literal',
            data: `
              @prefix ex: <http://example.org/> .
              @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
              ex:test a ex:TestClass ;
                ex:testProperty "42"^^xsd:integer .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Invalid: string literal',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "not a number" .
            `,
            expectedResult: 'invalid',
            expectedViolations: 1
          }
        ]
      });
    });
  });

  describe('String Constraints', () => {
    it('should validate pattern constraints', async () => {
      await tester.testConstraint({
        constraintType: 'pattern',
        constraintValue: '^[A-Z]{3}-[0-9]{4}$',
        testData: [
          {
            description: 'Valid: matches pattern',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "ABC-1234" .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Invalid: does not match pattern',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "invalid-format" .
            `,
            expectedResult: 'invalid',
            expectedViolations: 1
          }
        ]
      });
    });

    it('should validate minLength constraints', async () => {
      await tester.testConstraint({
        constraintType: 'minLength',
        constraintValue: 5,
        testData: [
          {
            description: 'Valid: exactly 5 characters',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "hello" .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Valid: more than 5 characters',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "hello world" .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Invalid: less than 5 characters',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "hi" .
            `,
            expectedResult: 'invalid',
            expectedViolations: 1
          }
        ]
      });
    });

    it('should validate maxLength constraints', async () => {
      await tester.testConstraint({
        constraintType: 'maxLength',
        constraintValue: 10,
        testData: [
          {
            description: 'Valid: exactly 10 characters',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "1234567890" .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Valid: less than 10 characters',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "short" .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Invalid: more than 10 characters',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "this is too long" .
            `,
            expectedResult: 'invalid',
            expectedViolations: 1
          }
        ]
      });
    });
  });

  describe('Numeric Constraints', () => {
    it('should validate minInclusive constraints', async () => {
      await tester.testConstraint({
        constraintType: 'minInclusive',
        constraintValue: 0,
        testData: [
          {
            description: 'Valid: exactly minimum value',
            data: `
              @prefix ex: <http://example.org/> .
              @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
              ex:test a ex:TestClass ;
                ex:testProperty "0"^^xsd:integer .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Valid: above minimum value',
            data: `
              @prefix ex: <http://example.org/> .
              @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
              ex:test a ex:TestClass ;
                ex:testProperty "42"^^xsd:integer .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Invalid: below minimum value',
            data: `
              @prefix ex: <http://example.org/> .
              @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
              ex:test a ex:TestClass ;
                ex:testProperty "-1"^^xsd:integer .
            `,
            expectedResult: 'invalid',
            expectedViolations: 1
          }
        ]
      });
    });

    it('should validate maxInclusive constraints', async () => {
      await tester.testConstraint({
        constraintType: 'maxInclusive',
        constraintValue: 100,
        testData: [
          {
            description: 'Valid: exactly maximum value',
            data: `
              @prefix ex: <http://example.org/> .
              @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
              ex:test a ex:TestClass ;
                ex:testProperty "100"^^xsd:integer .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Valid: below maximum value',
            data: `
              @prefix ex: <http://example.org/> .
              @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
              ex:test a ex:TestClass ;
                ex:testProperty "50"^^xsd:integer .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Invalid: above maximum value',
            data: `
              @prefix ex: <http://example.org/> .
              @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
              ex:test a ex:TestClass ;
                ex:testProperty "101"^^xsd:integer .
            `,
            expectedResult: 'invalid',
            expectedViolations: 1
          }
        ]
      });
    });
  });

  describe('Value Constraints', () => {
    it('should validate hasValue constraints', async () => {
      await tester.testConstraint({
        constraintType: 'hasValue',
        constraintValue: '"required-value"',
        testData: [
          {
            description: 'Valid: has required value',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "required-value" .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Valid: has required value among others',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "other-value", "required-value" .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Invalid: does not have required value',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "wrong-value" .
            `,
            expectedResult: 'invalid',
            expectedViolations: 1
          }
        ]
      });
    });

    it('should validate in constraints', async () => {
      await tester.testConstraint({
        constraintType: 'in',
        constraintValue: ['option1', 'option2', 'option3'],
        testData: [
          {
            description: 'Valid: value in allowed list',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "option2" .
            `,
            expectedResult: 'valid'
          },
          {
            description: 'Invalid: value not in allowed list',
            data: `
              @prefix ex: <http://example.org/> .
              ex:test a ex:TestClass ;
                ex:testProperty "invalid-option" .
            `,
            expectedResult: 'invalid',
            expectedViolations: 1
          }
        ]
      });
    });
  });

  describe('Performance Tests', () => {
    it('should validate constraints efficiently on large datasets', async () => {
      const results = await tester.performanceTest('minCount', 1000);
      
      expect(results.validationTime, 'Validation should complete within 1 second').toBeLessThan(1000);
      expect(results.throughput, 'Should process at least 100 items per second').toBeGreaterThan(100);
      expect(results.memoryUsage, 'Memory usage should be reasonable').toBeLessThan(50 * 1024 * 1024); // 50MB
    });

    it('should handle complex constraints without performance degradation', async () => {
      const complexShape = `
        @prefix sh: <http://www.w3.org/ns/shacl#> .
        @prefix ex: <http://example.org/> .
        @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

        ex:ComplexShape a sh:NodeShape ;
          sh:targetClass ex:TestClass ;
          sh:property [
            sh:path ex:prop1 ;
            sh:minCount 1 ;
            sh:datatype xsd:string ;
            sh:pattern "^[A-Z]" ;
            sh:minLength 3 ;
          ] ;
          sh:property [
            sh:path ex:prop2 ;
            sh:maxCount 5 ;
            sh:datatype xsd:integer ;
            sh:minInclusive 0 ;
            sh:maxInclusive 100 ;
          ] ;
          sh:property [
            sh:path ex:prop3 ;
            sh:in ( "A" "B" "C" ) ;
          ] .
      `;

      const engine = new SHACLValidationEngine();
      await engine.initialize(complexShape);

      const testData = Array.from({ length: 500 }, (_, i) => `
        ex:item${i} a ex:TestClass ;
          ex:prop1 "Test${i}" ;
          ex:prop2 "${i % 101}"^^xsd:integer ;
          ex:prop3 "${['A', 'B', 'C'][i % 3]}" .
      `).join('');

      const fullData = `@prefix ex: <http://example.org/> . @prefix xsd: <http://www.w3.org/2001/XMLSchema#> . ${testData}`;

      const startTime = performance.now();
      const result = await engine.validate(fullData);
      const endTime = performance.now();

      expect(endTime - startTime, 'Complex validation should complete within 2 seconds').toBeLessThan(2000);
      expect(result.conforms, 'All test data should be valid').toBe(true);
    });
  });
});

export { SHACLConstraintTester };