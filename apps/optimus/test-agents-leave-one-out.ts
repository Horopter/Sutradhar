/**
 * Leave-One-Out Testing Script
 * Tests each agent initialization individually to identify which one causes crashes
 */

import { SutradharClient } from './src/client/sutradhar-client';
import { SentinelService } from './src/services/sentinel-service';
import { getRepositories } from './src/server';

// List of all agents to test
const AGENTS = [
  { name: 'AccessibilityAgent', import: () => import('./src/agents/accessibility-agent') },
  { name: 'VoiceProfileAgent', import: () => import('./src/agents/voice-profile-agent') },
  { name: 'AuthAgent', import: () => import('./src/agents/auth-agent') },
  { name: 'CourseAgent', import: () => import('./src/agents/course-agent') },
  { name: 'TutoringAgent', import: () => import('./src/agents/tutoring-agent') },
  { name: 'QuizAgent', import: () => import('./src/agents/quiz-agent') },
  { name: 'CodeAgent', import: () => import('./src/agents/code-agent') },
  { name: 'ProgressAgent', import: () => import('./src/agents/progress-agent') },
  { name: 'ImageAgent', import: () => import('./src/agents/image-agent') },
  { name: 'StudyPlanAgent', import: () => import('./src/agents/study-plan-agent') },
  { name: 'NotificationAgent', import: () => import('./src/agents/notification-agent') },
  { name: 'AdaptiveLearningAgent', import: () => import('./src/agents/adaptive-learning-agent') },
  { name: 'AnalyticsAgent', import: () => import('./src/agents/analytics-agent') },
  { name: 'GamificationAgent', import: () => import('./src/agents/gamification-agent') },
  { name: 'ContentGenerationAgent', import: () => import('./src/agents/content-generation-agent') },
  { name: 'SocialAgent', import: () => import('./src/agents/social-agent') },
  { name: 'AssessmentAgent', import: () => import('./src/agents/assessment-agent') },
  { name: 'DoubtSolverAgent', import: () => import('./src/agents/doubt-solver-agent') },
  { name: 'CounsellorAgent', import: () => import('./src/agents/counsellor-agent') },
];

async function testAgent(agentName: string, AgentClass: any, sutradharClient: SutradharClient, sentinel: SentinelService, accessibilityAgent: any, repositories: any, tutoringAgent?: any, notificationAgent?: any) {
  try {
    console.log(`\n🧪 Testing ${agentName}...`);
    
    let agent;
    if (agentName === 'AccessibilityAgent') {
      agent = new AgentClass(sutradharClient, sentinel);
    } else if (agentName === 'VoiceProfileAgent') {
      agent = new AgentClass(sutradharClient, sentinel, accessibilityAgent);
    } else if (agentName === 'VoiceAgent') {
      agent = new AgentClass(sutradharClient, sentinel, accessibilityAgent, repositories, tutoringAgent, notificationAgent);
    } else {
      agent = new AgentClass(sutradharClient, sentinel, accessibilityAgent, repositories);
    }
    
    console.log(`✅ ${agentName} initialized successfully`);
    return { success: true, agentName };
  } catch (error: any) {
    console.error(`❌ ${agentName} FAILED:`, error.message);
    console.error(error.stack);
    return { success: false, agentName, error: error.message };
  }
}

async function testAllAgents() {
  console.log('🚀 Starting Leave-One-Out Agent Testing\n');
  console.log('='.repeat(60));
  
  // Initialize dependencies
  const sutradharClient = new SutradharClient(process.env.SUTRADHAR_URL || 'http://localhost:3999');
  const sentinel = new SentinelService(sutradharClient);
  
  // Test AccessibilityAgent first (required by others)
  console.log('\n📦 Step 1: Testing AccessibilityAgent (required dependency)...');
  const { AccessibilityAgent } = await import('./src/agents/accessibility-agent');
  const accessibilityAgent = new AccessibilityAgent(sutradharClient, sentinel);
  console.log('✅ AccessibilityAgent initialized');
  
  // Test VoiceProfileAgent
  console.log('\n📦 Step 2: Testing VoiceProfileAgent...');
  const { VoiceProfileAgent } = await import('./src/agents/voice-profile-agent');
  const voiceProfileAgent = new VoiceProfileAgent(sutradharClient, sentinel, accessibilityAgent);
  console.log('✅ VoiceProfileAgent initialized');
  
  const repositories = getRepositories();
  console.log(`\n📦 Repositories: ${repositories ? 'Available' : 'Not available (MongoDB not connected)'}`);
  
  // Test all other agents
  const results: Array<{ success: boolean; agentName: string; error?: string }> = [];
  
  for (const agentInfo of AGENTS) {
    if (agentInfo.name === 'AccessibilityAgent' || agentInfo.name === 'VoiceProfileAgent') {
      continue; // Already tested
    }
    
    try {
      const module = await agentInfo.import();
      const AgentClass = (module as any)[agentInfo.name];
      
      if (!AgentClass) {
        console.error(`❌ ${agentInfo.name}: Class not found in module`);
        results.push({ success: false, agentName: agentInfo.name, error: 'Class not found' });
        continue;
      }
      
      // Special handling for VoiceAgent which needs tutoringAgent and notificationAgent
      if (agentInfo.name === 'VoiceAgent') {
        const { TutoringAgent } = await import('./src/agents/tutoring-agent');
        const { NotificationAgent } = await import('./src/agents/notification-agent');
        const tutoringAgent = new TutoringAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
        const notificationAgent = new NotificationAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
        const result = await testAgent(agentInfo.name, AgentClass, sutradharClient, sentinel, accessibilityAgent, repositories, tutoringAgent, notificationAgent);
        results.push(result);
      } else {
        const result = await testAgent(agentInfo.name, AgentClass, sutradharClient, sentinel, accessibilityAgent, repositories);
        results.push(result);
      }
    } catch (error: any) {
      console.error(`❌ ${agentInfo.name}: Import failed -`, error.message);
      results.push({ success: false, agentName: agentInfo.name, error: `Import failed: ${error.message}` });
    }
  }
  
  // Print summary
  console.log('\n' + '='.repeat(60));
  console.log('\n📊 TEST SUMMARY\n');
  
  const successful = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);
  
  console.log(`✅ Successful: ${successful.length}/${results.length}`);
  successful.forEach(r => console.log(`   - ${r.agentName}`));
  
  if (failed.length > 0) {
    console.log(`\n❌ Failed: ${failed.length}/${results.length}`);
    failed.forEach(r => console.log(`   - ${r.agentName}: ${r.error}`));
    console.log('\n⚠️  These agents are causing initialization failures!');
  } else {
    console.log('\n🎉 All agents initialized successfully!');
  }
  
  console.log('\n' + '='.repeat(60));
}

// Run the tests
testAllAgents().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});

