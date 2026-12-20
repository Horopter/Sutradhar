#!/usr/bin/env ts-node

/**
 * Enhance Physics Lessons with Three.js Simulations
 * 
 * Adds simulation markers to physics lessons that will be rendered
 * as interactive 3D visualizations
 */

import * as fs from 'fs';
import * as path from 'path';

interface SimulationMarker {
  type: 'wave' | 'gravity' | 'electric-field' | 'magnetic-field' | 'projectile' | 'pendulum' | 'spring';
  title: string;
  instructions: string;
}

class PhysicsLessonEnhancer {
  private dataRepoPath: string;
  private optimusUrl: string;

  constructor(dataRepoPath: string) {
    this.dataRepoPath = dataRepoPath;
    this.optimusUrl = process.env.OPTIMUS_URL || 'http://localhost:3888';
  }

  /**
   * Determine appropriate simulation type based on lesson content
   */
  detectSimulationType(lessonContent: string, topic: string): SimulationMarker | null {
    const content = (lessonContent + ' ' + topic).toLowerCase();

    // Wave-related topics
    if (content.includes('wave') || content.includes('interference') || content.includes('superposition') || 
        content.includes('oscillation') || content.includes('vibration')) {
      return {
        type: 'wave',
        title: 'Wave Interference Simulation',
        instructions: 'Observe how waves interact and create interference patterns'
      };
    }

    // Gravity-related topics
    if (content.includes('gravity') || content.includes('orbital') || content.includes('planet') || 
        content.includes('satellite') || content.includes('gravitational')) {
      return {
        type: 'gravity',
        title: 'Gravitational Motion Simulation',
        instructions: 'Watch how objects move under the influence of gravity'
      };
    }

    // Electric field topics
    if (content.includes('electric field') || content.includes('electric charge') || 
        content.includes('coulomb') || content.includes('electrostatic')) {
      return {
        type: 'electric-field',
        title: 'Electric Field Visualization',
        instructions: 'Explore how electric charges create fields'
      };
    }

    // Magnetic field topics
    if (content.includes('magnetic field') || content.includes('magnet') || 
        content.includes('electromagnetic') || content.includes('flux')) {
      return {
        type: 'magnetic-field',
        title: 'Magnetic Field Visualization',
        instructions: 'See how magnetic fields form around magnets'
      };
    }

    // Projectile motion
    if (content.includes('projectile') || content.includes('trajectory') || 
        content.includes('ballistic') || (content.includes('motion') && content.includes('angle'))) {
      return {
        type: 'projectile',
        title: 'Projectile Motion Simulation',
        instructions: 'Observe the path of a projectile under gravity'
      };
    }

    // Pendulum
    if (content.includes('pendulum') || content.includes('oscillation') && content.includes('swing')) {
      return {
        type: 'pendulum',
        title: 'Pendulum Motion Simulation',
        instructions: 'Watch the periodic motion of a pendulum'
      };
    }

    // Spring/Harmonic motion
    if (content.includes('spring') || content.includes('harmonic') || 
        content.includes('simple harmonic') || content.includes('shm')) {
      return {
        type: 'spring',
        title: 'Spring Oscillation Simulation',
        instructions: 'Observe how springs oscillate with harmonic motion'
      };
    }

    return null;
  }

  /**
   * Format simulation marker as markdown
   */
  formatSimulationMarker(simulation: SimulationMarker): string {
    return `\n## Interactive Simulation\n\n<PhysicsSimulation 
  simulation-type="${simulation.type}" 
  title="${simulation.title}" 
  instructions="${simulation.instructions}"
  :height="500"
/>\n\n`;
  }

  /**
   * Enhance a single physics lesson
   */
  async enhanceLesson(lessonPath: string): Promise<void> {
    const lessonContent = fs.readFileSync(lessonPath, 'utf-8');
    const lessonId = path.basename(lessonPath, '.md');
    
    // Extract topic from lesson title
    const titleMatch = lessonContent.match(/^#\s+(.+)/m);
    const topic = titleMatch ? titleMatch[1] : lessonId.replace(/Lesson_\d+_/, '').replace(/_/g, ' ');

    console.log(`\n⚛️  Enhancing: ${topic}`);

    // Check if already enhanced
    if (lessonContent.includes('<PhysicsSimulation')) {
      console.log(`   ⏭️  Already enhanced, skipping`);
      return;
    }

    // Detect appropriate simulation
    const simulation = this.detectSimulationType(lessonContent, topic);
    
    if (!simulation) {
      console.log(`   ⚠️  No suitable simulation detected`);
      return;
    }

    console.log(`   🎮 Detected simulation: ${simulation.type}`);

    // Format simulation marker
    const simulationSection = this.formatSimulationMarker(simulation);
    
    // Insert simulation after the main content but before "Additional Resources" or at the end
    let enhancedContent = lessonContent;
    const resourcesIndex = enhancedContent.indexOf('## Additional Resources');
    const summaryIndex = enhancedContent.indexOf('## Summary');
    
    // Try to insert after first major section or before summary/resources
    let insertIndex = -1;
    if (summaryIndex !== -1) {
      insertIndex = summaryIndex;
    } else if (resourcesIndex !== -1) {
      insertIndex = resourcesIndex;
    } else {
      // Insert after first ## section
      const firstSectionMatch = lessonContent.match(/^##\s+.+$/m);
      if (firstSectionMatch) {
        const nextSectionMatch = lessonContent.indexOf('\n##', firstSectionMatch.index! + firstSectionMatch[0].length);
        if (nextSectionMatch !== -1) {
          insertIndex = nextSectionMatch;
        } else {
          // Insert at end
          insertIndex = enhancedContent.length;
        }
      } else {
        insertIndex = enhancedContent.length;
      }
    }

    if (insertIndex !== -1) {
      enhancedContent = enhancedContent.slice(0, insertIndex) + simulationSection + enhancedContent.slice(insertIndex);
    } else {
      enhancedContent += simulationSection;
    }

    // Save enhanced lesson
    fs.writeFileSync(lessonPath, enhancedContent, 'utf-8');
    console.log(`   ✅ Enhanced lesson saved`);
  }

  /**
   * Enhance all physics lessons
   */
  async enhanceAllPhysicsLessons(limit?: number): Promise<void> {
    console.log('🚀 Starting Physics Lesson Enhancement\n');

    const physicsPath = path.join(this.dataRepoPath, 'Science', 'Physics');
    if (!fs.existsSync(physicsPath)) {
      console.error(`Physics directory not found: ${physicsPath}`);
      return;
    }

    const files = fs.readdirSync(physicsPath)
      .filter(file => file.endsWith('.md') && file.startsWith('Lesson_'))
      .sort();

    const filesToProcess = limit ? files.slice(0, limit) : files;
    
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Processing: Science/Physics`);
    console.log(`Lessons: ${filesToProcess.length}`);
    console.log(`${'='.repeat(60)}`);

    let totalEnhanced = 0;

    for (const file of filesToProcess) {
      const lessonPath = path.join(physicsPath, file);
      try {
        await this.enhanceLesson(lessonPath);
        totalEnhanced++;
      } catch (error: any) {
        console.error(`   ❌ Error enhancing ${file}:`, error.message);
      }
    }

    console.log(`\n✅ Enhanced ${totalEnhanced} physics lessons`);
  }
}

// Main execution
async function main() {
  const dataRepoPath = path.join(__dirname, '..', 'data_repository');
  
  if (!fs.existsSync(dataRepoPath)) {
    console.error(`Data repository not found: ${dataRepoPath}`);
    process.exit(1);
  }

  const enhancer = new PhysicsLessonEnhancer(dataRepoPath);
  const limit = process.argv[2] ? parseInt(process.argv[2], 10) : undefined;
  
  await enhancer.enhanceAllPhysicsLessons(limit);
}

if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { PhysicsLessonEnhancer };

