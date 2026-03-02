import { readFile, writeFile } from 'fs/promises';
import { existsSync } from 'fs';
import { resolve as dnsResolve, resolveSoa } from 'dns';
import { promisify } from 'util';

const resolveNs = promisify(dnsResolve);
const resolveSoaRecord = promisify(resolveSoa);

interface DomainsConfig {
  domains: string[];
}

interface DomainResult {
  name: string;
  tld: string;
  fullDomain: string;
  available: boolean;
  error?: string;
}

interface AvailableDomainsFile {
  availableDomains: string[];
  lastUpdated: string;
}

async function checkDomainAvailability(domain: string): Promise<boolean> {
  try {
    // Check SOA (Start of Authority) record first
    // ALL registered domains MUST have an SOA record
    // This is more reliable than NS records
    const soa = await resolveSoaRecord(domain);
    
    // If we got SOA record, domain is definitely registered (taken)
    if (soa) {
      return false;
    }
    
    // No SOA found (shouldn't reach here normally)
    return true;
  } catch (soaError: any) {
    // If SOA lookup fails, try NS records as backup
    try {
      const nameservers = await resolveNs(domain, 'NS');
      
      // If we got nameservers, domain is registered (taken)
      if (nameservers && nameservers.length > 0) {
        return false;
      }
    } catch (nsError: any) {
      // Both SOA and NS failed - check error codes
      const errorCode = soaError.code || nsError.code;
      
      // NXDOMAIN = domain doesn't exist = available
      if (errorCode === 'ENOTFOUND' || errorCode === 'ENODATA') {
        return true;
      }
      
      // SERVFAIL or timeout might mean domain is in a weird state
      // Be conservative and mark as taken to avoid false positives
      if (errorCode === 'ESERVFAIL' || errorCode === 'ETIMEOUT') {
        return false;
      }
      
      // For other errors, rethrow
      throw soaError;
    }
    
    // If NS check passed but SOA failed, still consider it taken
    return false;
  }
}

async function checkDomains() {
  console.log('🔍 Domain Availability Checker\n');
  console.log('━'.repeat(60));
  
  try {
    // Read existing available domains
    let existingAvailable: string[] = [];
    const availableDomainsPath = './available-domains.json';
    
    if (existsSync(availableDomainsPath)) {
      const availableContent = await readFile(availableDomainsPath, 'utf-8');
      const availableData: AvailableDomainsFile = JSON.parse(availableContent);
      existingAvailable = availableData.availableDomains || [];
      console.log(`📂 Loaded ${existingAvailable.length} previously available domain(s)\n`);
    }
    
    // Read domains from JSON file
    const fileContent = await readFile('./domains.json', 'utf-8');
    const config: DomainsConfig = JSON.parse(fileContent);
    
    if (!config.domains || config.domains.length === 0) {
      console.log('❌ No domains found in domains.json');
      return;
    }
    
    console.log(`📋 Checking ${config.domains.length} domain(s) for .com and .ai availability...\n`);
    
    const results: DomainResult[] = [];
    const tlds = ['com', 'ai'];
    
    for (const domainName of config.domains) {
      for (const tld of tlds) {
        const fullDomain = `${domainName}.${tld}`;
        
        try {
          console.log(`⏳ Checking ${fullDomain}...`);
          const available = await checkDomainAvailability(fullDomain);
          
          results.push({
            name: domainName,
            tld,
            fullDomain,
            available
          });
          
          const status = available ? '✅ AVAILABLE' : '❌ TAKEN';
          console.log(`   ${status}\n`);
          
          // Add small delay to avoid rate limiting
          await new Promise(resolve => setTimeout(resolve, 1000));
          
        } catch (error: any) {
          console.log(`   ⚠️  ERROR: ${error.message}\n`);
          results.push({
            name: domainName,
            tld,
            fullDomain,
            available: false,
            error: error.message
          });
        }
      }
    }
    
    // Summary
    console.log('━'.repeat(60));
    console.log('\n📊 SUMMARY\n');
    
    const available = results.filter(r => r.available && !r.error);
    const taken = results.filter(r => !r.available && !r.error);
    const errors = results.filter(r => r.error);
    
    if (available.length > 0) {
      console.log('✅ Available domains:');
      available.forEach(r => console.log(`   • ${r.fullDomain}`));
      console.log('');
    }
    
    if (taken.length > 0) {
      console.log('❌ Taken domains:');
      taken.forEach(r => console.log(`   • ${r.fullDomain}`));
      console.log('');
    }
    
    if (errors.length > 0) {
      console.log('⚠️  Errors:');
      errors.forEach(r => console.log(`   • ${r.fullDomain}: ${r.error}`));
      console.log('');
    }
    
    console.log(`Total checked: ${results.length} | Available: ${available.length} | Taken: ${taken.length} | Errors: ${errors.length}`);
    
    // Update available domains file with only currently available domains
    const currentlyAvailable = available.map(r => r.fullDomain);
    const allAvailable = [...new Set([...existingAvailable, ...currentlyAvailable])].sort();
    
    const availableDomainsData: AvailableDomainsFile = {
      availableDomains: allAvailable,
      lastUpdated: new Date().toISOString()
    };
    
    await writeFile(
      availableDomainsPath,
      JSON.stringify(availableDomainsData, null, 2) + '\n',
      'utf-8'
    );
    
    console.log(`\n💾 Saved ${allAvailable.length} total available domain(s) to available-domains.json`);
    
  } catch (error: any) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

checkDomains();