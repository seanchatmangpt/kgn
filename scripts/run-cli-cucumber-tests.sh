#!/bin/bash

# KGEN CLI Cucumber Test Runner
# Comprehensive script to run CLI integration tests with proper setup and validation

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 KGEN CLI Cucumber Test Runner${NC}"
echo -e "${BLUE}=====================================${NC}"

# Function to print colored output
print_status() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

# Check prerequisites
print_info "Checking prerequisites..."

# Check if Node.js is available
if ! command -v node &> /dev/null; then
    print_error "Node.js is not installed or not in PATH"
    exit 1
fi

# Check if pnpm is available
if ! command -v pnpm &> /dev/null; then
    print_error "pnpm is not installed or not in PATH"
    exit 1
fi

# Check if we're in the right directory
if [ ! -f "package.json" ] || [ ! -d "packages/kgen-cli" ]; then
    print_error "Please run this script from the KGEN project root directory"
    exit 1
fi

print_status "Prerequisites check passed"

# Install dependencies if needed
print_info "Checking dependencies..."
if [ ! -d "node_modules" ] || [ ! -d "packages/kgen-cli/node_modules" ]; then
    print_info "Installing dependencies..."
    pnpm install
    print_status "Dependencies installed"
else
    print_status "Dependencies already installed"
fi

# Build the project if needed
print_info "Building project..."
if [ ! -f "packages/kgen-cli/bin/kgen.js" ]; then
    print_error "KGEN CLI binary not found. Please build the project first."
    exit 1
fi

# Check if CLI is executable
if ! node packages/kgen-cli/bin/kgen.js --help &> /dev/null; then
    print_warning "KGEN CLI may not be working correctly, but continuing with tests..."
else
    print_status "KGEN CLI is functional"
fi

# Clean up any existing test workspaces
print_info "Cleaning up test environment..."
rm -rf test-workspace test-results
mkdir -p test-results
print_status "Test environment cleaned"

# Run the cucumber tests
print_info "Running KGEN CLI Cucumber tests..."
echo -e "${BLUE}═══════════════════════════════════════${NC}"

# Set environment variables for testing
export NODE_ENV=test
export KGEN_TEST_MODE=true
export KGEN_LOG_LEVEL=error

# Run tests with different configurations
TEST_PASSED=true

echo -e "\n${BLUE}📋 Running CLI Validation Tests...${NC}"
if pnpm test:cucumber features/cli-validation.feature; then
    print_status "CLI Validation tests passed"
else
    print_error "CLI Validation tests failed"
    TEST_PASSED=false
fi

echo -e "\n${BLUE}🏗️  Running CLI Artifact Generation Tests...${NC}"
if pnpm test:cucumber features/cli-artifact-generation.feature; then
    print_status "CLI Artifact Generation tests passed"
else
    print_error "CLI Artifact Generation tests failed"
    TEST_PASSED=false
fi

echo -e "\n${BLUE}🌐 Running CLI Graph Operations Tests...${NC}"
if pnpm test:cucumber features/cli-graph-operations.feature; then
    print_status "CLI Graph Operations tests passed"
else
    print_error "CLI Graph Operations tests failed"
    TEST_PASSED=false
fi

echo -e "\n${BLUE}⚠️  Running CLI Error Handling Tests...${NC}"
if pnpm test:cucumber features/cli-error-handling.feature; then
    print_status "CLI Error Handling tests passed"
else
    print_error "CLI Error Handling tests failed"
    TEST_PASSED=false
fi

echo -e "\n${BLUE}🔗 Running CLI Command Chaining Tests...${NC}"
if pnpm test:cucumber features/cli-command-chaining.feature; then
    print_status "CLI Command Chaining tests passed"
else
    print_error "CLI Command Chaining tests failed"
    TEST_PASSED=false
fi

# Run all tests together for comprehensive coverage
echo -e "\n${BLUE}🎯 Running All CLI Tests Together...${NC}"
if pnpm test:cucumber; then
    print_status "All CLI tests passed in comprehensive run"
else
    print_error "Some CLI tests failed in comprehensive run"
    TEST_PASSED=false
fi

# Generate test report
echo -e "\n${BLUE}📊 Generating Test Report...${NC}"
echo "KGEN CLI Cucumber Test Report" > test-results/cucumber-summary.txt
echo "Generated: $(date)" >> test-results/cucumber-summary.txt
echo "" >> test-results/cucumber-summary.txt

if [ "$TEST_PASSED" = true ]; then
    echo "Overall Status: PASSED" >> test-results/cucumber-summary.txt
    print_status "All CLI cucumber tests passed! 🎉"
else
    echo "Overall Status: FAILED" >> test-results/cucumber-summary.txt
    print_error "Some CLI cucumber tests failed. Check the logs above."
fi

echo "" >> test-results/cucumber-summary.txt
echo "Test Features:" >> test-results/cucumber-summary.txt
echo "- CLI Validation Commands" >> test-results/cucumber-summary.txt
echo "- CLI Artifact Generation" >> test-results/cucumber-summary.txt
echo "- CLI Graph Operations" >> test-results/cucumber-summary.txt
echo "- CLI Error Handling" >> test-results/cucumber-summary.txt
echo "- CLI Command Chaining" >> test-results/cucumber-summary.txt

echo -e "\n${BLUE}📁 Test artifacts saved to test-results/"${NC}

# Clean up test workspace unless preservation is requested
if [ "$PRESERVE_TEST_WORKSPACE" != "true" ]; then
    print_info "Cleaning up test workspace..."
    rm -rf test-workspace
    print_status "Test workspace cleaned"
else
    print_info "Test workspace preserved at: test-workspace/"
fi

echo -e "\n${BLUE}=====================================${NC}"
if [ "$TEST_PASSED" = true ]; then
    echo -e "${GREEN}🎉 KGEN CLI Cucumber Tests Completed Successfully!${NC}"
    exit 0
else
    echo -e "${RED}💥 KGEN CLI Cucumber Tests Failed!${NC}"
    echo -e "${YELLOW}Check the output above for details.${NC}"
    exit 1
fi
