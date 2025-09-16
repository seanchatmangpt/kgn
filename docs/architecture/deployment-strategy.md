# Deployment Strategy & System Integration
**Production-Ready Job Hunting System Deployment**

## Overview

This document outlines the deployment strategy for the job hunting system, focusing on reliability, scalability, and operational excellence. The deployment prioritizes correctness and data accuracy over speed, ensuring all extracted information is real and verifiable.

## Deployment Architecture

### Multi-Environment Strategy

```typescript
interface DeploymentEnvironments {
  development: {
    purpose: 'Feature development and testing',
    infrastructure: 'Local Docker Compose',
    dataVolume: 'Limited test data',
    monitoring: 'Basic logging'
  },

  staging: {
    purpose: 'Integration testing and validation',
    infrastructure: 'Kubernetes cluster (small)',
    dataVolume: 'Subset of production data',
    monitoring: 'Full observability stack'
  },

  production: {
    purpose: 'Live job hunting system',
    infrastructure: 'Kubernetes cluster (HA)',
    dataVolume: 'Full dataset with backups',
    monitoring: 'Enterprise monitoring + alerting'
  }
}
```

## Container Architecture

### Multi-Stage Docker Builds

#### Data Extraction Service
```dockerfile
# extraction-service.dockerfile
FROM node:18-alpine AS base

# Install system dependencies for browser automation
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    freetype-dev \
    harfbuzz \
    ca-certificates \
    ttf-freefont \
    webkit2gtk-4.0

# Set Playwright to use system Chromium
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

FROM base AS dependencies

WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

FROM base AS build

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build
RUN npm run test  # Ensure all tests pass before building image

FROM base AS runtime

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S extraction -u 1001

WORKDIR /app

# Copy production dependencies and built application
COPY --from=dependencies --chown=extraction:nodejs /app/node_modules ./node_modules
COPY --from=build --chown=extraction:nodejs /app/dist ./dist
COPY --from=build --chown=extraction:nodejs /app/package.json ./

USER extraction

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD node dist/health-check.js

CMD ["node", "dist/extraction-service.js"]
```

#### Vision Processing Service
```dockerfile
# vision-service.dockerfile
FROM python:3.11-slim AS base

# Install system dependencies for image processing
RUN apt-get update && apt-get install -y \
    tesseract-ocr \
    tesseract-ocr-eng \
    libtesseract-dev \
    poppler-utils \
    libgl1-mesa-glx \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

FROM base AS dependencies

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

FROM base AS runtime

WORKDIR /app

# Copy Python dependencies
COPY --from=dependencies /usr/local/lib/python3.11/site-packages /usr/local/lib/python3.11/site-packages
COPY --from=dependencies /usr/local/bin /usr/local/bin

# Copy application code
COPY src/ ./src/
COPY config/ ./config/

# Create non-root user
RUN useradd --create-home --shell /bin/bash vision
RUN chown -R vision:vision /app
USER vision

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=15s --start-period=45s --retries=3 \
  CMD python src/health_check.py

CMD ["python", "src/vision_service.py"]
```

## Kubernetes Deployment

### Namespace and Resource Organization

```yaml
# namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: job-hunting-system
  labels:
    name: job-hunting-system
    environment: production
```

### ConfigMaps and Secrets

```yaml
# config/application-config.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
  namespace: job-hunting-system
data:
  NODE_ENV: "production"
  LOG_LEVEL: "info"
  RATE_LIMIT_LINKEDIN: "10"
  RATE_LIMIT_INDEED: "20"
  EXTRACTION_TIMEOUT: "30000"
  VALIDATION_STRICT_MODE: "true"
  PROVENANCE_TRACKING: "enabled"

---
apiVersion: v1
kind: Secret
metadata:
  name: app-secrets
  namespace: job-hunting-system
type: Opaque
data:
  DATABASE_URL: <base64-encoded-connection-string>
  REDIS_URL: <base64-encoded-redis-url>
  ENCRYPTION_KEY: <base64-encoded-encryption-key>
  CLAUDE_API_KEY: <base64-encoded-claude-key>
  OPENAI_API_KEY: <base64-encoded-openai-key>
```

### Data Extraction Service Deployment

```yaml
# deployments/extraction-service.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: extraction-service
  namespace: job-hunting-system
  labels:
    app: extraction-service
    component: data-processing
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  selector:
    matchLabels:
      app: extraction-service
  template:
    metadata:
      labels:
        app: extraction-service
        component: data-processing
    spec:
      containers:
      - name: extraction-service
        image: job-hunting/extraction-service:v1.2.3
        ports:
        - containerPort: 3000
          name: http
        env:
        - name: NODE_ENV
          valueFrom:
            configMapKeyRef:
              name: app-config
              key: NODE_ENV
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: app-secrets
              key: DATABASE_URL
        resources:
          requests:
            memory: "1Gi"
            cpu: "500m"
          limits:
            memory: "2Gi"
            cpu: "1000m"
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
          timeoutSeconds: 5
          failureThreshold: 3
        readinessProbe:
          httpGet:
            path: /ready
            port: 3000
          initialDelaySeconds: 10
          periodSeconds: 5
          timeoutSeconds: 3
          failureThreshold: 2
        volumeMounts:
        - name: temp-storage
          mountPath: /tmp/extractions
        - name: screenshot-storage
          mountPath: /app/screenshots
      volumes:
      - name: temp-storage
        emptyDir:
          sizeLimit: 1Gi
      - name: screenshot-storage
        persistentVolumeClaim:
          claimName: screenshot-pvc
      nodeSelector:
        kubernetes.io/os: linux
      tolerations:
      - key: "extraction-workload"
        operator: "Equal"
        value: "true"
        effect: "NoSchedule"

---
apiVersion: v1
kind: Service
metadata:
  name: extraction-service
  namespace: job-hunting-system
spec:
  selector:
    app: extraction-service
  ports:
  - name: http
    port: 80
    targetPort: 3000
  type: ClusterIP
```

### Database Deployments

#### PostgreSQL Primary Database

```yaml
# databases/postgresql.yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: postgresql
  namespace: job-hunting-system
spec:
  serviceName: postgresql
  replicas: 1
  selector:
    matchLabels:
      app: postgresql
  template:
    metadata:
      labels:
        app: postgresql
    spec:
      containers:
      - name: postgresql
        image: postgres:14-alpine
        env:
        - name: POSTGRES_DB
          value: "jobhunting"
        - name: POSTGRES_USER
          value: "jobhunting"
        - name: POSTGRES_PASSWORD
          valueFrom:
            secretKeyRef:
              name: postgresql-secret
              key: password
        - name: PGDATA
          value: /var/lib/postgresql/data/pgdata
        ports:
        - containerPort: 5432
          name: postgresql
        volumeMounts:
        - name: postgresql-storage
          mountPath: /var/lib/postgresql/data
        resources:
          requests:
            memory: "2Gi"
            cpu: "1000m"
          limits:
            memory: "4Gi"
            cpu: "2000m"
        livenessProbe:
          exec:
            command:
            - /bin/sh
            - -c
            - pg_isready -U jobhunting
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          exec:
            command:
            - /bin/sh
            - -c
            - pg_isready -U jobhunting
          initialDelaySeconds: 5
          periodSeconds: 5
  volumeClaimTemplates:
  - metadata:
      name: postgresql-storage
    spec:
      accessModes: ["ReadWriteOnce"]
      resources:
        requests:
          storage: 100Gi
      storageClassName: fast-ssd

---
apiVersion: v1
kind: Service
metadata:
  name: postgresql
  namespace: job-hunting-system
spec:
  selector:
    app: postgresql
  ports:
  - name: postgresql
    port: 5432
    targetPort: 5432
  clusterIP: None
```

#### Apache Jena Fuseki (RDF Store)

```yaml
# databases/jena-fuseki.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: jena-fuseki
  namespace: job-hunting-system
spec:
  replicas: 2
  selector:
    matchLabels:
      app: jena-fuseki
  template:
    metadata:
      labels:
        app: jena-fuseki
    spec:
      containers:
      - name: jena-fuseki
        image: stain/jena-fuseki:4.7.0
        env:
        - name: ADMIN_PASSWORD
          valueFrom:
            secretKeyRef:
              name: fuseki-secret
              key: admin-password
        - name: JVM_ARGS
          value: "-Xmx4g -Xms2g"
        ports:
        - containerPort: 3030
          name: fuseki
        volumeMounts:
        - name: fuseki-data
          mountPath: /fuseki/databases
        - name: fuseki-config
          mountPath: /fuseki/config
        resources:
          requests:
            memory: "3Gi"
            cpu: "1000m"
          limits:
            memory: "6Gi"
            cpu: "2000m"
        livenessProbe:
          httpGet:
            path: /$/ping
            port: 3030
          initialDelaySeconds: 60
          periodSeconds: 30
        readinessProbe:
          httpGet:
            path: /$/ping
            port: 3030
          initialDelaySeconds: 30
          periodSeconds: 10
      volumes:
      - name: fuseki-data
        persistentVolumeClaim:
          claimName: fuseki-data-pvc
      - name: fuseki-config
        configMap:
          name: fuseki-config

---
apiVersion: v1
kind: Service
metadata:
  name: jena-fuseki
  namespace: job-hunting-system
spec:
  selector:
    app: jena-fuseki
  ports:
  - name: fuseki
    port: 3030
    targetPort: 3030
  type: ClusterIP
```

## Load Balancing and Ingress

### Nginx Ingress Controller

```yaml
# ingress/job-hunting-ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: job-hunting-ingress
  namespace: job-hunting-system
  annotations:
    kubernetes.io/ingress.class: "nginx"
    nginx.ingress.kubernetes.io/ssl-redirect: "true"
    nginx.ingress.kubernetes.io/use-regex: "true"
    nginx.ingress.kubernetes.io/rate-limit: "100"
    nginx.ingress.kubernetes.io/rate-limit-window: "1m"
    cert-manager.io/cluster-issuer: "letsencrypt-prod"
spec:
  tls:
  - hosts:
    - api.jobhunt.example.com
    secretName: job-hunting-tls
  rules:
  - host: api.jobhunt.example.com
    http:
      paths:
      - path: /api/v1/extract
        pathType: Prefix
        backend:
          service:
            name: extraction-service
            port:
              number: 80
      - path: /api/v1/vision
        pathType: Prefix
        backend:
          service:
            name: vision-service
            port:
              number: 80
      - path: /api/v1/validate
        pathType: Prefix
        backend:
          service:
            name: validation-service
            port:
              number: 80
```

## Monitoring and Observability

### Prometheus Monitoring Stack

```yaml
# monitoring/prometheus-config.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: prometheus-config
  namespace: job-hunting-system
data:
  prometheus.yml: |
    global:
      scrape_interval: 15s
      evaluation_interval: 15s

    rule_files:
      - "/etc/prometheus/rules/*.yml"

    scrape_configs:
    - job_name: 'extraction-service'
      static_configs:
      - targets: ['extraction-service:80']
      metrics_path: '/metrics'
      scrape_interval: 30s

    - job_name: 'vision-service'
      static_configs:
      - targets: ['vision-service:80']
      metrics_path: '/metrics'
      scrape_interval: 30s

    - job_name: 'postgresql'
      static_configs:
      - targets: ['postgres-exporter:9187']

    - job_name: 'redis'
      static_configs:
      - targets: ['redis-exporter:9121']

---
apiVersion: v1
kind: ConfigMap
metadata:
  name: prometheus-rules
  namespace: job-hunting-system
data:
  job-hunting.yml: |
    groups:
    - name: job_hunting_alerts
      rules:
      - alert: ExtractionServiceDown
        expr: up{job="extraction-service"} == 0
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "Extraction service is down"
          description: "Extraction service has been down for more than 5 minutes"

      - alert: HighExtractionFailureRate
        expr: rate(job_extraction_failures_total[5m]) > 0.1
        for: 2m
        labels:
          severity: warning
        annotations:
          summary: "High extraction failure rate"
          description: "Extraction failure rate is {{ $value }} failures per second"

      - alert: LowDataQualityScore
        expr: avg(job_extraction_quality_score) < 0.7
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "Low data quality scores detected"
          description: "Average data quality score is {{ $value }}"
```

### Custom Metrics Collection

```typescript
// src/metrics/extraction-metrics.ts
import { Registry, Counter, Histogram, Gauge } from 'prom-client'

export class ExtractionMetrics {
  private registry = new Registry()

  private extractionCounter = new Counter({
    name: 'job_extractions_total',
    help: 'Total number of job extractions',
    labelNames: ['platform', 'status', 'confidence_level'],
    registers: [this.registry]
  })

  private extractionDuration = new Histogram({
    name: 'job_extraction_duration_seconds',
    help: 'Duration of job extractions',
    labelNames: ['platform', 'method'],
    buckets: [0.5, 1, 2, 5, 10, 30, 60],
    registers: [this.registry]
  })

  private qualityScore = new Gauge({
    name: 'job_extraction_quality_score',
    help: 'Quality score of job extractions',
    labelNames: ['platform', 'data_type'],
    registers: [this.registry]
  })

  private validationFailures = new Counter({
    name: 'job_validation_failures_total',
    help: 'Total validation failures',
    labelNames: ['validation_type', 'error_type'],
    registers: [this.registry]
  })

  recordExtraction(platform: string, duration: number, quality: number, success: boolean) {
    const status = success ? 'success' : 'failure'
    const confidenceLevel = quality > 0.8 ? 'high' : quality > 0.5 ? 'medium' : 'low'

    this.extractionCounter.inc({ platform, status, confidence_level: confidenceLevel })
    this.extractionDuration.observe({ platform, method: 'playwright' }, duration)
    this.qualityScore.set({ platform, data_type: 'job_posting' }, quality)
  }

  recordValidationFailure(validationType: string, errorType: string) {
    this.validationFailures.inc({ validation_type: validationType, error_type: errorType })
  }

  getMetrics(): string {
    return this.registry.metrics()
  }
}
```

## CI/CD Pipeline

### GitHub Actions Workflow

```yaml
# .github/workflows/deploy.yml
name: Deploy Job Hunting System

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:14
        env:
          POSTGRES_PASSWORD: postgres
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
    - uses: actions/checkout@v3

    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
        cache: 'npm'

    - name: Install dependencies
      run: npm ci

    - name: Run linting
      run: npm run lint

    - name: Run type checking
      run: npm run typecheck

    - name: Run unit tests
      run: npm run test
      env:
        DATABASE_URL: postgres://postgres:postgres@localhost:5432/test

    - name: Run BDD tests
      run: npm run test:cucumber
      env:
        DATABASE_URL: postgres://postgres:postgres@localhost:5432/test

    - name: Validate GitHub Actions
      run: act --list -W .github/workflows/

  security:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v3

    - name: Run Snyk vulnerability scan
      uses: snyk/actions/node@master
      env:
        SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}
      with:
        args: --severity-threshold=high

    - name: Run OWASP Dependency Check
      uses: dependency-check/Dependency-Check_Action@main
      with:
        project: 'job-hunting-system'
        path: '.'
        format: 'ALL'

  build:
    needs: [test, security]
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'

    steps:
    - uses: actions/checkout@v3

    - name: Build and push Docker images
      run: |
        docker build -t job-hunting/extraction-service:${{ github.sha }} -f dockerfiles/extraction-service.dockerfile .
        docker build -t job-hunting/vision-service:${{ github.sha }} -f dockerfiles/vision-service.dockerfile .

        # Push to registry
        echo ${{ secrets.DOCKER_PASSWORD }} | docker login -u ${{ secrets.DOCKER_USERNAME }} --password-stdin
        docker push job-hunting/extraction-service:${{ github.sha }}
        docker push job-hunting/vision-service:${{ github.sha }}

  deploy-staging:
    needs: build
    runs-on: ubuntu-latest
    environment: staging

    steps:
    - uses: actions/checkout@v3

    - name: Deploy to staging
      run: |
        kubectl config use-context staging-cluster
        kubectl set image deployment/extraction-service extraction-service=job-hunting/extraction-service:${{ github.sha }} -n job-hunting-staging
        kubectl rollout status deployment/extraction-service -n job-hunting-staging

    - name: Run integration tests
      run: |
        npm run test:integration
      env:
        API_BASE_URL: https://staging-api.jobhunt.example.com

  deploy-production:
    needs: deploy-staging
    runs-on: ubuntu-latest
    environment: production
    if: github.ref == 'refs/heads/main'

    steps:
    - uses: actions/checkout@v3

    - name: Deploy to production
      run: |
        kubectl config use-context production-cluster
        kubectl set image deployment/extraction-service extraction-service=job-hunting/extraction-service:${{ github.sha }} -n job-hunting-system
        kubectl rollout status deployment/extraction-service -n job-hunting-system

    - name: Verify deployment
      run: |
        kubectl get pods -n job-hunting-system
        curl -f https://api.jobhunt.example.com/health
```

## Backup and Disaster Recovery

### Automated Backup Strategy

```yaml
# backup/backup-cronjob.yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: database-backup
  namespace: job-hunting-system
spec:
  schedule: "0 2 * * *"  # Daily at 2 AM
  jobTemplate:
    spec:
      template:
        spec:
          containers:
          - name: pg-backup
            image: postgres:14-alpine
            env:
            - name: PGPASSWORD
              valueFrom:
                secretKeyRef:
                  name: postgresql-secret
                  key: password
            command:
            - /bin/bash
            - -c
            - |
              set -e
              BACKUP_FILE="/backup/jobhunting-$(date +%Y%m%d_%H%M%S).sql"
              pg_dump -h postgresql -U jobhunting jobhunting > $BACKUP_FILE
              gzip $BACKUP_FILE

              # Upload to S3
              aws s3 cp $BACKUP_FILE.gz s3://job-hunting-backups/postgresql/

              # Keep only last 30 days of backups locally
              find /backup -name "*.sql.gz" -mtime +30 -delete
            volumeMounts:
            - name: backup-storage
              mountPath: /backup
          volumes:
          - name: backup-storage
            persistentVolumeClaim:
              claimName: backup-pvc
          restartPolicy: OnFailure
```

### Recovery Procedures

```bash
#!/bin/bash
# scripts/restore-database.sh

set -e

BACKUP_DATE=${1:-$(date +%Y%m%d)}
BACKUP_FILE="jobhunting-${BACKUP_DATE}_*.sql.gz"

echo "Restoring database from backup: $BACKUP_FILE"

# Download backup from S3
aws s3 cp s3://job-hunting-backups/postgresql/$BACKUP_FILE /tmp/

# Extract backup
gunzip /tmp/$BACKUP_FILE

# Stop applications
kubectl scale deployment extraction-service --replicas=0 -n job-hunting-system
kubectl scale deployment vision-service --replicas=0 -n job-hunting-system

# Restore database
kubectl exec -it postgresql-0 -n job-hunting-system -- psql -U jobhunting -d jobhunting -f /tmp/jobhunting-${BACKUP_DATE}_*.sql

# Restart applications
kubectl scale deployment extraction-service --replicas=3 -n job-hunting-system
kubectl scale deployment vision-service --replicas=2 -n job-hunting-system

echo "Database restoration completed"
```

## Production Verification Checklist

### Pre-Deployment Verification

```bash
#!/bin/bash
# scripts/pre-deployment-check.sh

echo "Running pre-deployment verification..."

# 1. Verify all tests pass
echo "✓ Running test suite..."
npm test && npm run test:cucumber

# 2. Verify GitHub Actions are valid
echo "✓ Validating GitHub Actions..."
act --list -W .github/workflows/

# 3. Verify Docker images build successfully
echo "✓ Building Docker images..."
docker build -t test/extraction-service -f dockerfiles/extraction-service.dockerfile .
docker build -t test/vision-service -f dockerfiles/vision-service.dockerfile .

# 4. Verify Kubernetes manifests are valid
echo "✓ Validating Kubernetes manifests..."
kubectl apply --dry-run=client -f k8s/

# 5. Verify SHACL shapes are valid
echo "✓ Validating SHACL shapes..."
kgen validate graph ontologies/job-hunting.ttl --shacl

# 6. Run security scans
echo "✓ Running security scans..."
npm audit
snyk test

echo "Pre-deployment verification completed ✓"
```

### Post-Deployment Verification

```bash
#!/bin/bash
# scripts/post-deployment-check.sh

API_BASE_URL=${1:-"https://api.jobhunt.example.com"}

echo "Running post-deployment verification..."

# 1. Health check endpoints
echo "✓ Checking service health..."
curl -f $API_BASE_URL/health
curl -f $API_BASE_URL/ready

# 2. Test job extraction functionality
echo "✓ Testing job extraction..."
curl -X POST $API_BASE_URL/api/v1/extract \
  -H "Content-Type: application/json" \
  -d '{"url": "https://linkedin.com/jobs/view/test", "validate": true}' \
  -f

# 3. Test PDF processing
echo "✓ Testing PDF processing..."
curl -X POST $API_BASE_URL/api/v1/resume/analyze \
  -F "file=@test-resume.pdf" \
  -f

# 4. Verify database connectivity
echo "✓ Testing database connectivity..."
kubectl exec -it postgresql-0 -n job-hunting-system -- pg_isready -U jobhunting

# 5. Check metrics endpoint
echo "✓ Verifying metrics collection..."
curl -f $API_BASE_URL/metrics

# 6. Verify data quality
echo "✓ Checking data quality metrics..."
QUALITY_SCORE=$(curl -s $API_BASE_URL/api/v1/metrics/quality | jq '.averageQuality')
if (( $(echo "$QUALITY_SCORE < 0.8" | bc -l) )); then
  echo "⚠️ Warning: Data quality score is below threshold: $QUALITY_SCORE"
else
  echo "✓ Data quality score is acceptable: $QUALITY_SCORE"
fi

echo "Post-deployment verification completed ✓"
```

## Rollback Strategy

### Automated Rollback

```bash
#!/bin/bash
# scripts/rollback.sh

PREVIOUS_VERSION=${1:-"previous"}

echo "Rolling back to version: $PREVIOUS_VERSION"

# 1. Rollback Kubernetes deployments
kubectl rollout undo deployment/extraction-service -n job-hunting-system
kubectl rollout undo deployment/vision-service -n job-hunting-system

# 2. Wait for rollback to complete
kubectl rollout status deployment/extraction-service -n job-hunting-system
kubectl rollout status deployment/vision-service -n job-hunting-system

# 3. Verify rollback success
./scripts/post-deployment-check.sh

# 4. If database migration rollback is needed
if [ "$2" = "--rollback-db" ]; then
  echo "Rolling back database migrations..."
  kubectl exec -it postgresql-0 -n job-hunting-system -- psql -U jobhunting -d jobhunting -c "SELECT version FROM schema_migrations ORDER BY version DESC LIMIT 5;"
  # Manual intervention required for database rollback
fi

echo "Rollback completed"
```

This deployment strategy ensures:

1. **Reliability**: Multi-environment testing and validation
2. **Accuracy**: Comprehensive testing before production deployment
3. **Monitoring**: Complete observability and alerting
4. **Recovery**: Automated backups and disaster recovery procedures
5. **Security**: Vulnerability scanning and security best practices
6. **Scalability**: Kubernetes-based auto-scaling and load balancing

The deployment prioritizes correctness and data accuracy over speed, ensuring the job hunting system extracts and processes real data reliably in production.