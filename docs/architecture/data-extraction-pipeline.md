# Data Extraction Pipeline Architecture
**Robust Browser Automation & Real Data Capture**

## Overview

The data extraction pipeline is the core component responsible for accurately capturing job posting data from various platforms using proper browser automation. This document details the implementation strategy, error handling, and quality assurance mechanisms.

## Browser Automation Strategy

### Technology Decision: Playwright

**Rationale:**
- Cross-browser support (Chrome, Firefox, Safari, Edge)
- Better handling of modern SPAs and dynamic content
- Built-in waiting mechanisms and retry logic
- Network interception capabilities
- Mobile device simulation
- Superior debugging tools

### Implementation Architecture

```typescript
interface BrowserAutomationEngine {
  // Browser lifecycle management
  initializeBrowser(config: BrowserConfig): Promise<Browser>
  createContext(options: ContextOptions): Promise<BrowserContext>
  closeBrowser(): Promise<void>

  // Navigation and waiting
  navigateToJob(url: string): Promise<Page>
  waitForJobContent(selectors: string[]): Promise<void>
  detectPageType(page: Page): Promise<JobPlatform>

  // Data extraction
  extractJobData(page: Page): Promise<RawJobData>
  captureScreenshot(page: Page, options?: ScreenshotOptions): Promise<Buffer>

  // Interaction capabilities
  scrollToLoadContent(page: Page): Promise<void>
  handleCookieConsent(page: Page): Promise<void>
  bypassRateLimiting(page: Page): Promise<void>
}
```

### Platform-Specific Extractors

#### LinkedIn Extractor

```typescript
class LinkedInExtractor implements PlatformExtractor {
  private readonly selectors = {
    jobTitle: '[data-job-title], .job-title',
    company: '[data-job-company], .job-company',
    location: '[data-job-location], .job-location',
    description: '[data-job-description], .job-description',
    requirements: '.job-criteria-list, .job-requirements',
    salary: '[data-job-salary], .salary-range',
    jobId: '[data-job-id]',
    applyButton: '.jobs-apply-button, [data-control-name="jobdetails_topcard_inapply"]'
  }

  async extractJobData(page: Page): Promise<LinkedInJobData> {
    // Wait for job details to load
    await page.waitForSelector(this.selectors.jobTitle, { timeout: 30000 })

    // Handle dynamic content loading
    await this.loadFullDescription(page)

    // Extract structured data
    const jobData = await page.evaluate((selectors) => {
      const extractText = (selector: string): string => {
        const element = document.querySelector(selector)
        return element?.textContent?.trim() || ''
      }

      const extractList = (selector: string): string[] => {
        const elements = document.querySelectorAll(selector + ' li')
        return Array.from(elements).map(el => el.textContent?.trim() || '')
      }

      // Extract LinkedIn job ID from URL or data attributes
      const jobId = this.extractJobId()

      return {
        platform: 'linkedin',
        jobId,
        title: extractText(selectors.jobTitle),
        company: extractText(selectors.company),
        location: extractText(selectors.location),
        description: extractText(selectors.description),
        requirements: extractList(selectors.requirements),
        salary: extractText(selectors.salary),
        url: window.location.href,
        extractedAt: new Date().toISOString()
      }
    }, this.selectors)

    // Validate required fields
    this.validateRequiredFields(jobData)

    return jobData as LinkedInJobData
  }

  private async loadFullDescription(page: Page): Promise<void> {
    try {
      // Click "Show more" button if present
      const showMoreButton = await page.$('.jobs-description__footer-button')
      if (showMoreButton) {
        await showMoreButton.click()
        await page.waitForTimeout(1000)
      }

      // Scroll to load lazy content
      await page.evaluate(() => {
        const description = document.querySelector('.job-description')
        if (description) {
          description.scrollIntoView({ behavior: 'smooth' })
        }
      })

      await page.waitForTimeout(2000)
    } catch (error) {
      console.warn('Could not expand full description:', error.message)
    }
  }

  private extractJobId(): string | null {
    // Multiple strategies to extract LinkedIn job ID
    const url = window.location.href

    // Strategy 1: URL parameter
    const urlMatch = url.match(/currentJobId=(\d+)/)
    if (urlMatch) return urlMatch[1]

    // Strategy 2: View parameter
    const viewMatch = url.match(/jobs\/view\/(\d+)/)
    if (viewMatch) return viewMatch[1]

    // Strategy 3: Data attribute
    const jobElement = document.querySelector('[data-job-id]')
    if (jobElement) {
      return jobElement.getAttribute('data-job-id')
    }

    return null
  }
}
```

#### Indeed Extractor

```typescript
class IndeedExtractor implements PlatformExtractor {
  private readonly selectors = {
    jobTitle: '[data-testid="jobsearch-JobInfoHeader-title"]',
    company: '[data-testid="inlineHeader-companyName"]',
    location: '[data-testid="job-location"]',
    salary: '[data-testid="job-compensation"]',
    description: '#jobDescriptionText',
    requirements: '.jobsearch-JobComponent-description ul li'
  }

  async extractJobData(page: Page): Promise<IndeedJobData> {
    // Wait for job content
    await page.waitForSelector(this.selectors.jobTitle, { timeout: 30000 })

    // Handle Indeed's anti-bot measures
    await this.handleAntiBot(page)

    const jobData = await page.evaluate((selectors) => {
      // Similar extraction logic adapted for Indeed's structure
      return {
        platform: 'indeed',
        title: document.querySelector(selectors.jobTitle)?.textContent?.trim(),
        company: document.querySelector(selectors.company)?.textContent?.trim(),
        location: document.querySelector(selectors.location)?.textContent?.trim(),
        salary: document.querySelector(selectors.salary)?.textContent?.trim(),
        description: document.querySelector(selectors.description)?.textContent?.trim(),
        requirements: Array.from(document.querySelectorAll(selectors.requirements))
          .map(el => el.textContent?.trim()).filter(Boolean),
        url: window.location.href,
        extractedAt: new Date().toISOString()
      }
    }, this.selectors)

    return jobData as IndeedJobData
  }

  private async handleAntiBot(page: Page): Promise<void> {
    // Check for CAPTCHA or rate limiting
    const captcha = await page.$('iframe[title*="recaptcha"]')
    if (captcha) {
      throw new Error('CAPTCHA detected - manual intervention required')
    }

    // Check for rate limiting message
    const rateLimitText = await page.textContent('body')
    if (rateLimitText?.includes('unusual traffic')) {
      throw new Error('Rate limited by Indeed')
    }
  }
}
```

## Quality Assurance Pipeline

### Multi-Stage Validation

```typescript
class ExtractionQualityAssurance {
  async validateExtraction(data: RawJobData): Promise<ValidationResult> {
    const validations = await Promise.all([
      this.validateSchema(data),
      this.validateCompleteness(data),
      this.validateConsistency(data),
      this.validateBusinessRules(data),
      this.detectAnomalies(data)
    ])

    return this.aggregateValidations(validations)
  }

  private async validateSchema(data: RawJobData): Promise<SchemaValidation> {
    const schema = z.object({
      platform: z.enum(['linkedin', 'indeed', 'glassdoor']),
      title: z.string().min(1).max(300),
      company: z.string().min(1).max(200),
      location: z.string().optional(),
      description: z.string().min(10),
      requirements: z.array(z.string()).default([]),
      salary: z.string().optional(),
      url: z.string().url(),
      extractedAt: z.string().datetime()
    })

    try {
      schema.parse(data)
      return { valid: true, errors: [] }
    } catch (error) {
      return { valid: false, errors: error.errors }
    }
  }

  private async validateCompleteness(data: RawJobData): Promise<CompletenessValidation> {
    const requiredFields = ['title', 'company', 'description']
    const optionalFields = ['location', 'salary', 'requirements']

    const missingRequired = requiredFields.filter(field => !data[field])
    const missingOptional = optionalFields.filter(field => !data[field])

    const completenessScore = (
      (requiredFields.length - missingRequired.length) / requiredFields.length * 0.8 +
      (optionalFields.length - missingOptional.length) / optionalFields.length * 0.2
    )

    return {
      score: completenessScore,
      missingRequired,
      missingOptional,
      isValid: missingRequired.length === 0
    }
  }

  private async validateConsistency(data: RawJobData): Promise<ConsistencyValidation> {
    const issues: string[] = []

    // Check title-company consistency
    if (data.title && data.company) {
      const titleLower = data.title.toLowerCase()
      const companyLower = data.company.toLowerCase()

      // Title shouldn't contain company name (usually indicates parsing error)
      if (titleLower.includes(companyLower) && companyLower.length > 5) {
        issues.push('Title contains company name - possible parsing error')
      }
    }

    // Check description length consistency
    if (data.description && data.description.length < 50) {
      issues.push('Description too short - possible incomplete extraction')
    }

    // Check URL-platform consistency
    const urlPlatform = this.extractPlatformFromUrl(data.url)
    if (urlPlatform && urlPlatform !== data.platform) {
      issues.push(`Platform mismatch: URL suggests ${urlPlatform}, data says ${data.platform}`)
    }

    return {
      isValid: issues.length === 0,
      issues,
      score: Math.max(0, 1 - (issues.length * 0.2))
    }
  }

  private async detectAnomalies(data: RawJobData): Promise<AnomalyDetection> {
    const anomalies: string[] = []

    // Detect unusually short or long fields
    if (data.title && (data.title.length < 5 || data.title.length > 200)) {
      anomalies.push('Title length anomaly')
    }

    if (data.company && (data.company.length < 2 || data.company.length > 100)) {
      anomalies.push('Company name length anomaly')
    }

    // Detect non-ASCII characters that might indicate encoding issues
    const hasEncodingIssues = [data.title, data.company, data.description]
      .some(text => text && /[^\x00-\x7F]/.test(text) && !/[À-ÿ]/.test(text))

    if (hasEncodingIssues) {
      anomalies.push('Possible character encoding issues')
    }

    // Detect HTML tags that weren't stripped
    const hasHtmlTags = [data.title, data.company, data.description]
      .some(text => text && /<[^>]+>/.test(text))

    if (hasHtmlTags) {
      anomalies.push('HTML tags detected in extracted text')
    }

    return {
      hasAnomalies: anomalies.length > 0,
      anomalies,
      riskScore: Math.min(1, anomalies.length * 0.3)
    }
  }
}
```

## Error Handling & Recovery

### Robust Error Recovery System

```typescript
class ExtractionErrorHandler {
  async executeWithRecovery<T>(
    operation: () => Promise<T>,
    context: ExtractionContext
  ): Promise<T> {
    let lastError: Error

    for (const strategy of this.getRecoveryStrategies(context)) {
      try {
        await strategy.prepare()
        const result = await operation()
        await strategy.cleanup()
        return result
      } catch (error) {
        lastError = error
        console.warn(`Strategy ${strategy.name} failed:`, error.message)

        if (strategy.shouldAbort(error)) {
          break
        }

        await strategy.recover(error)
      }
    }

    throw new ExtractionError(
      `All recovery strategies failed. Last error: ${lastError.message}`,
      { context, lastError }
    )
  }

  private getRecoveryStrategies(context: ExtractionContext): RecoveryStrategy[] {
    return [
      new RetryStrategy({ maxRetries: 3, backoffMs: 1000 }),
      new UserAgentRotationStrategy(),
      new ProxyRotationStrategy(),
      new HeadlessToggleStrategy(),
      new SlowModeStrategy(),
      new FallbackSelectorStrategy(),
      new ManualInterventionStrategy()
    ]
  }
}

class RetryStrategy implements RecoveryStrategy {
  constructor(private config: { maxRetries: number; backoffMs: number }) {}

  async prepare(): Promise<void> {
    // No preparation needed
  }

  async recover(error: Error): Promise<void> {
    if (this.attempts >= this.config.maxRetries) {
      throw error
    }

    this.attempts++
    const delay = this.config.backoffMs * Math.pow(2, this.attempts - 1)
    await this.sleep(delay + Math.random() * 1000)
  }

  shouldAbort(error: Error): boolean {
    // Abort on permanent errors
    return error.message.includes('CAPTCHA') ||
           error.message.includes('permanently blocked')
  }

  async cleanup(): Promise<void> {
    this.attempts = 0
  }
}

class UserAgentRotationStrategy implements RecoveryStrategy {
  private userAgents = [
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36'
  ]

  async prepare(): Promise<void> {
    const randomUA = this.userAgents[Math.floor(Math.random() * this.userAgents.length)]
    await this.context.page.setUserAgent(randomUA)
  }

  async recover(error: Error): Promise<void> {
    // Rotate to next user agent
    await this.prepare()
  }

  shouldAbort(error: Error): boolean {
    return false
  }

  async cleanup(): Promise<void> {
    // Reset to default user agent
  }
}
```

## Screenshot and Visual Validation

### Screenshot Pipeline

```typescript
class ScreenshotProcessor {
  async captureJobPosting(page: Page, jobData: RawJobData): Promise<ScreenshotData> {
    // Capture full page screenshot
    const fullPageBuffer = await page.screenshot({
      fullPage: true,
      type: 'png'
    })

    // Capture job details area specifically
    const jobDetailsSelector = this.getJobDetailsSelector(jobData.platform)
    const jobDetailsBuffer = await page.screenshot({
      clip: await this.getElementBounds(page, jobDetailsSelector),
      type: 'png'
    })

    // Generate metadata
    const metadata = {
      url: page.url(),
      timestamp: new Date().toISOString(),
      platform: jobData.platform,
      jobId: jobData.jobId || null,
      viewport: await page.viewportSize(),
      hash: this.calculateHash(fullPageBuffer)
    }

    return {
      fullPage: fullPageBuffer,
      jobDetails: jobDetailsBuffer,
      metadata
    }
  }

  private async getElementBounds(page: Page, selector: string): Promise<{ x: number, y: number, width: number, height: number } | null> {
    try {
      const element = await page.$(selector)
      if (!element) return null

      return await element.boundingBox()
    } catch (error) {
      console.warn(`Could not get bounds for ${selector}:`, error.message)
      return null
    }
  }

  private getJobDetailsSelector(platform: string): string {
    const selectors = {
      linkedin: '.job-details, .jobs-details',
      indeed: '.jobsearch-JobComponent, .job-component',
      glassdoor: '.job-details, .job-view'
    }
    return selectors[platform] || '.job-details'
  }

  private calculateHash(buffer: Buffer): string {
    return crypto.createHash('sha256').update(buffer).digest('hex')
  }
}
```

## Rate Limiting and Ethical Scraping

### Respectful Extraction Framework

```typescript
class EthicalScrapingManager {
  private rateLimiters = new Map<string, RateLimiter>()
  private robotsCache = new Map<string, RobotsRules>()

  async canExtractFromUrl(url: string): Promise<boolean> {
    const domain = new URL(url).hostname

    // Check robots.txt compliance
    const robotsAllowed = await this.checkRobotsCompliance(url)
    if (!robotsAllowed) {
      console.warn(`Robots.txt disallows scraping: ${url}`)
      return false
    }

    // Check rate limiting
    const rateLimiter = this.getRateLimiter(domain)
    const rateLimitOk = await rateLimiter.canMakeRequest()
    if (!rateLimitOk) {
      console.warn(`Rate limit exceeded for ${domain}`)
      return false
    }

    return true
  }

  private async checkRobotsCompliance(url: string): Promise<boolean> {
    const domain = new URL(url).hostname

    if (this.robotsCache.has(domain)) {
      const rules = this.robotsCache.get(domain)!
      return rules.isAllowed('*', url)
    }

    try {
      const robotsUrl = `https://${domain}/robots.txt`
      const response = await fetch(robotsUrl, { timeout: 5000 })
      const robotsTxt = await response.text()

      const rules = this.parseRobotsTxt(robotsTxt)
      this.robotsCache.set(domain, rules)

      return rules.isAllowed('*', url)
    } catch (error) {
      // If we can't fetch robots.txt, assume allowed
      console.warn(`Could not fetch robots.txt for ${domain}:`, error.message)
      return true
    }
  }

  private getRateLimiter(domain: string): RateLimiter {
    if (!this.rateLimiters.has(domain)) {
      const config = this.getRateLimitConfig(domain)
      this.rateLimiters.set(domain, new RateLimiter(config))
    }
    return this.rateLimiters.get(domain)!
  }

  private getRateLimitConfig(domain: string): RateLimitConfig {
    const configs = {
      'linkedin.com': { requestsPerMinute: 10, burstSize: 3 },
      'indeed.com': { requestsPerMinute: 20, burstSize: 5 },
      'glassdoor.com': { requestsPerMinute: 15, burstSize: 4 }
    }

    return configs[domain] || { requestsPerMinute: 5, burstSize: 2 }
  }
}
```

## Platform Detection and Routing

### Intelligent Platform Recognition

```typescript
class PlatformDetector {
  async detectPlatform(url: string, page?: Page): Promise<JobPlatform> {
    // Primary detection via URL
    const urlPlatform = this.detectFromUrl(url)
    if (urlPlatform) return urlPlatform

    // Secondary detection via page content
    if (page) {
      const contentPlatform = await this.detectFromContent(page)
      if (contentPlatform) return contentPlatform
    }

    throw new Error(`Unknown job platform for URL: ${url}`)
  }

  private detectFromUrl(url: string): JobPlatform | null {
    const hostname = new URL(url).hostname.toLowerCase()

    const platformMap = {
      'linkedin.com': 'linkedin',
      'indeed.com': 'indeed',
      'glassdoor.com': 'glassdoor',
      'monster.com': 'monster',
      'ziprecruiter.com': 'ziprecruiter',
      'careerbuilder.com': 'careerbuilder'
    }

    for (const [domain, platform] of Object.entries(platformMap)) {
      if (hostname.includes(domain)) {
        return platform as JobPlatform
      }
    }

    return null
  }

  private async detectFromContent(page: Page): Promise<JobPlatform | null> {
    const indicators = await page.evaluate(() => {
      const indicators = {
        linkedin: [
          'data-job-id',
          '.jobs-details',
          'linkedin.com/jobs',
          '.jobs-apply-button'
        ],
        indeed: [
          '[data-testid="jobsearch-JobInfoHeader-title"]',
          '#jobDescriptionText',
          'indeed.com',
          '.indeed-apply-button'
        ],
        glassdoor: [
          '.job-details',
          '.glassdoor-logo',
          'glassdoor.com',
          '.apply-btn'
        ]
      }

      const results = {}
      for (const [platform, selectors] of Object.entries(indicators)) {
        results[platform] = selectors.some(selector => {
          if (selector.startsWith('.') || selector.startsWith('[') || selector.startsWith('#')) {
            return document.querySelector(selector) !== null
          } else {
            return document.documentElement.innerHTML.includes(selector)
          }
        })
      }

      return results
    })

    // Return platform with highest confidence
    const detectedPlatforms = Object.entries(indicators)
      .filter(([_, detected]) => detected)
      .map(([platform, _]) => platform)

    return detectedPlatforms.length > 0 ? detectedPlatforms[0] as JobPlatform : null
  }
}
```

## Performance Optimization

### Extraction Performance Monitor

```typescript
class ExtractionPerformanceMonitor {
  private metrics = new Map<string, PerformanceMetrics>()

  async measureExtraction<T>(
    operation: () => Promise<T>,
    context: { platform: string, url: string }
  ): Promise<T> {
    const startTime = performance.now()
    const startMemory = process.memoryUsage()

    try {
      const result = await operation()

      const duration = performance.now() - startTime
      const endMemory = process.memoryUsage()
      const memoryDelta = endMemory.heapUsed - startMemory.heapUsed

      this.recordMetrics(context.platform, {
        duration,
        memoryUsage: memoryDelta,
        success: true,
        timestamp: new Date()
      })

      return result
    } catch (error) {
      const duration = performance.now() - startTime

      this.recordMetrics(context.platform, {
        duration,
        memoryUsage: 0,
        success: false,
        error: error.message,
        timestamp: new Date()
      })

      throw error
    }
  }

  getPerformanceReport(): PerformanceReport {
    const report = {}

    for (const [platform, metrics] of this.metrics) {
      const successfulExtractions = metrics.filter(m => m.success)
      const failedExtractions = metrics.filter(m => !m.success)

      report[platform] = {
        totalExtractions: metrics.length,
        successRate: successfulExtractions.length / metrics.length,
        averageDuration: this.average(successfulExtractions.map(m => m.duration)),
        averageMemoryUsage: this.average(successfulExtractions.map(m => m.memoryUsage)),
        commonErrors: this.getCommonErrors(failedExtractions)
      }
    }

    return report
  }
}
```

This data extraction pipeline provides:

1. **Platform-Specific Extractors**: Tailored for LinkedIn, Indeed, and other major job boards
2. **Robust Error Handling**: Multiple recovery strategies and fallback mechanisms
3. **Quality Assurance**: Multi-stage validation and anomaly detection
4. **Ethical Scraping**: Robots.txt compliance and respectful rate limiting
5. **Performance Monitoring**: Comprehensive metrics and optimization
6. **Visual Validation**: Screenshot capture for verification and debugging

The pipeline prioritizes accuracy and reliability while maintaining ethical scraping practices and providing complete audit trails for all extracted data.