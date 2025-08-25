# Public Works Bidding and Contract Management System

A comprehensive smart contract system built on Stacks blockchain using Clarity for managing public works projects, from contractor qualification through payment processing.

## System Overview

This system provides a complete solution for public sector project management with the following key features:

- **Contractor Qualification**: Verify contractor credentials, bonding, and eligibility
- **Bid Management**: Secure bid submission, evaluation, and award process
- **Contract Monitoring**: Track project milestones and performance metrics
- **Payment Processing**: Automated payments based on milestone completion
- **Change Orders**: Manage project modifications and cost adjustments

## Smart Contracts

### 1. Contractor Registry (`contractor-registry.clar`)
Manages contractor profiles, qualifications, and bonding verification.

**Key Functions:**
- Register new contractors with required documentation
- Update contractor status and qualifications
- Verify bonding and insurance requirements
- Track contractor performance history

### 2. Project Manager (`project-manager.clar`)
Handles project creation, specifications, and lifecycle management.

**Key Functions:**
- Create new public works projects
- Define project requirements and specifications
- Set bidding periods and evaluation criteria
- Manage project status transitions

### 3. Bid System (`bid-system.clar`)
Manages the bidding process from submission to evaluation.

**Key Functions:**
- Submit sealed bids during bidding period
- Reveal bids after submission deadline
- Evaluate bids against criteria
- Award contracts to winning bidders

### 4. Contract Monitor (`contract-monitor.clar`)
Tracks contract execution, milestones, and performance.

**Key Functions:**
- Define project milestones and deliverables
- Track milestone completion
- Monitor contractor performance
- Handle dispute resolution

### 5. Payment Processor (`payment-processor.clar`)
Manages payments, change orders, and financial tracking.

**Key Functions:**
- Process milestone-based payments
- Handle change order requests
- Track project costs and budget
- Manage payment approvals and releases

## Data Structures

### Contractor Profile
```clarity
{
  contractor-id: uint,
  name: (string-ascii 100),
  license-number: (string-ascii 50),
  bond-amount: uint,
  insurance-verified: bool,
  performance-rating: uint,
  active-status: bool
}
