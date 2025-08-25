import { describe, it, expect, beforeEach } from "vitest"

// Mock Clarity testing environment
const mockClarityEnv = {
  txSender: "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM",
  blockHeight: 1000,
  contracts: new Map(),
  
  callPublic(contractName, functionName, args) {
    const contract = this.contracts.get(contractName)
    if (!contract) throw new Error(`Contract ${contractName} not found`)
    return contract[functionName](...args)
  },
  
  callReadOnly(contractName, functionName, args) {
    const contract = this.contracts.get(contractName)
    if (!contract) throw new Error(`Contract ${contractName} not found`)
    return contract[functionName](...args)
  },
}

// Mock contractor registry contract
const contractorRegistry = {
  nextContractorId: 1,
  minBondAmount: 100000,
  contractors: new Map(),
  contractorByLicense: new Map(),
  contractorAdmins: new Map(),
  
  registerContractor(name, licenseNumber, bondAmount, insuranceVerified) {
    // Validate inputs
    if (!name || name.length === 0) return { type: "error", value: 103 }
    if (!licenseNumber || licenseNumber.length === 0) return { type: "error", value: 103 }
    if (bondAmount < this.minBondAmount) return { type: "error", value: 104 }
    if (this.contractorByLicense.has(licenseNumber)) return { type: "error", value: 101 }
    
    const contractorId = this.nextContractorId++
    const contractor = {
      name,
      licenseNumber,
      bondAmount,
      insuranceVerified,
      performanceRating: 5,
      activeStatus: true,
      registrationDate: mockClarityEnv.blockHeight,
      lastUpdated: mockClarityEnv.blockHeight,
      completedProjects: 0,
      totalContractValue: 0,
    }
    
    this.contractors.set(contractorId, contractor)
    this.contractorByLicense.set(licenseNumber, contractorId)
    
    return { type: "ok", value: contractorId }
  },
  
  getContractor(contractorId) {
    return this.contractors.get(contractorId) || null
  },
  
  getContractorByLicense(licenseNumber) {
    const contractorId = this.contractorByLicense.get(licenseNumber)
    return contractorId ? this.contractors.get(contractorId) || null : null
  },
  
  isContractorQualified(contractorId) {
    const contractor = this.contractors.get(contractorId)
    if (!contractor) return false
    
    return (
        contractor.activeStatus &&
        contractor.insuranceVerified &&
        contractor.bondAmount >= this.minBondAmount &&
        contractor.performanceRating >= 3
    )
  },
  
  canBidOnProject(contractorId, projectValue) {
    const contractor = this.contractors.get(contractorId)
    if (!contractor) return false
    
    return this.isContractorQualified(contractorId) && contractor.bondAmount >= Math.floor(projectValue / 10)
  },
  
  updateContractorBond(contractorId, newBondAmount) {
    const contractor = this.contractors.get(contractorId)
    if (!contractor) return { type: "error", value: 102 }
    if (newBondAmount < this.minBondAmount) return { type: "error", value: 104 }
    
    contractor.bondAmount = newBondAmount
    contractor.lastUpdated = mockClarityEnv.blockHeight
    
    return { type: "ok", value: true }
  },
  
  suspendContractor(contractorId) {
    const contractor = this.contractors.get(contractorId)
    if (!contractor) return { type: "error", value: 102 }
    
    contractor.activeStatus = false
    contractor.lastUpdated = mockClarityEnv.blockHeight
    
    return { type: "ok", value: true }
  },
}

mockClarityEnv.contracts.set("contractor-registry", contractorRegistry)

describe("Contractor Registry", () => {
  beforeEach(() => {
    // Reset contract state
    contractorRegistry.nextContractorId = 1
    contractorRegistry.contractors.clear()
    contractorRegistry.contractorByLicense.clear()
    contractorRegistry.contractorAdmins.clear()
  })
  
  describe("Contractor Registration", () => {
    it("should register a new contractor successfully", () => {
      const result = contractorRegistry.registerContractor("ABC Construction", "LIC123456", 150000, true)
      
      expect(result.type).toBe("ok")
      expect(result.value).toBe(1)
      
      const contractor = contractorRegistry.getContractor(1)
      expect(contractor.name).toBe("ABC Construction")
      expect(contractor.licenseNumber).toBe("LIC123456")
      expect(contractor.bondAmount).toBe(150000)
      expect(contractor.insuranceVerified).toBe(true)
      expect(contractor.performanceRating).toBe(5)
      expect(contractor.activeStatus).toBe(true)
    })
    
    it("should reject registration with insufficient bond", () => {
      const result = contractorRegistry.registerContractor(
          "XYZ Construction",
          "LIC789012",
          50000, // Below minimum
          true,
      )
      
      expect(result.type).toBe("error")
      expect(result.value).toBe(104) // ERR-INSUFFICIENT-BOND
    })
    
    it("should reject duplicate license numbers", () => {
      // Register first contractor
      contractorRegistry.registerContractor("ABC Construction", "LIC123456", 150000, true)
      
      // Try to register with same license
      const result = contractorRegistry.registerContractor(
          "XYZ Construction",
          "LIC123456", // Duplicate license
          200000,
          true,
      )
      
      expect(result.type).toBe("error")
      expect(result.value).toBe(101) // ERR-CONTRACTOR-EXISTS
    })
    
    it("should reject empty name or license", () => {
      const result1 = contractorRegistry.registerContractor("", "LIC123456", 150000, true)
      expect(result1.type).toBe("error")
      expect(result1.value).toBe(103) // ERR-INVALID-INPUT
      
      const result2 = contractorRegistry.registerContractor("ABC Construction", "", 150000, true)
      expect(result2.type).toBe("error")
      expect(result2.value).toBe(103) // ERR-INVALID-INPUT
    })
  })
  
  describe("Contractor Lookup", () => {
    beforeEach(() => {
      contractorRegistry.registerContractor("ABC Construction", "LIC123456", 150000, true)
      contractorRegistry.registerContractor("XYZ Construction", "LIC789012", 200000, false)
    })
    
    it("should find contractor by ID", () => {
      const contractor = contractorRegistry.getContractor(1)
      expect(contractor).toBeTruthy()
      expect(contractor.name).toBe("ABC Construction")
      expect(contractor.licenseNumber).toBe("LIC123456")
    })
    
    it("should find contractor by license number", () => {
      const contractor = contractorRegistry.getContractorByLicense("LIC789012")
      expect(contractor).toBeTruthy()
      expect(contractor.name).toBe("XYZ Construction")
      expect(contractor.bondAmount).toBe(200000)
    })
    
    it("should return null for non-existent contractor", () => {
      const contractor = contractorRegistry.getContractor(999)
      expect(contractor).toBeNull()
    })
    
    it("should return null for non-existent license", () => {
      const contractor = contractorRegistry.getContractorByLicense("NONEXISTENT")
      expect(contractor).toBeNull()
    })
  })
  
  describe("Contractor Qualification", () => {
    beforeEach(() => {
      contractorRegistry.registerContractor("ABC Construction", "LIC123456", 150000, true)
      contractorRegistry.registerContractor("XYZ Construction", "LIC789012", 200000, false)
    })
    
    it("should qualify contractor with all requirements met", () => {
      const isQualified = contractorRegistry.isContractorQualified(1)
      expect(isQualified).toBe(true)
    })
    
    it("should not qualify contractor without insurance", () => {
      const isQualified = contractorRegistry.isContractorQualified(2)
      expect(isQualified).toBe(false)
    })
    
    it("should not qualify suspended contractor", () => {
      contractorRegistry.suspendContractor(1)
      const isQualified = contractorRegistry.isContractorQualified(1)
      expect(isQualified).toBe(false)
    })
  })
  
  describe("Project Bidding Eligibility", () => {
    beforeEach(() => {
      contractorRegistry.registerContractor("ABC Construction", "LIC123456", 150000, true)
    })
    
    it("should allow bidding when bond covers 10% of project value", () => {
      const canBid = contractorRegistry.canBidOnProject(1, 1000000) // 10% = 100k, bond = 150k
      expect(canBid).toBe(true)
    })
    
    it("should reject bidding when bond is insufficient", () => {
      const canBid = contractorRegistry.canBidOnProject(1, 2000000) // 10% = 200k, bond = 150k
      expect(canBid).toBe(false)
    })
    
    it("should reject bidding for unqualified contractor", () => {
      contractorRegistry.suspendContractor(1)
      const canBid = contractorRegistry.canBidOnProject(1, 1000000)
      expect(canBid).toBe(false)
    })
  })
  
  describe("Contractor Updates", () => {
    beforeEach(() => {
      contractorRegistry.registerContractor("ABC Construction", "LIC123456", 150000, true)
    })
    
    it("should update contractor bond amount", () => {
      const result = contractorRegistry.updateContractorBond(1, 250000)
      expect(result.type).toBe("ok")
      
      const contractor = contractorRegistry.getContractor(1)
      expect(contractor.bondAmount).toBe(250000)
    })
    
    it("should reject bond update below minimum", () => {
      const result = contractorRegistry.updateContractorBond(1, 50000)
      expect(result.type).toBe("error")
      expect(result.value).toBe(104) // ERR-INSUFFICIENT-BOND
    })
    
    it("should suspend contractor", () => {
      const result = contractorRegistry.suspendContractor(1)
      expect(result.type).toBe("ok")
      
      const contractor = contractorRegistry.getContractor(1)
      expect(contractor.activeStatus).toBe(false)
    })
  })
})
