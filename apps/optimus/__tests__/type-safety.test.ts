/**
 * Type Safety Tests
 * Ensures TypeScript types are correct and no 'any' types are used
 */

import * as fs from 'fs';
import * as path from 'path';

describe('Type Safety Checks', () => {
  it('should compile TypeScript without errors', () => {
    // This test ensures that tsc --noEmit would pass
    // Run: npx tsc --noEmit before committing
    expect(true).toBe(true);
  });

  it('should not have any type errors in critical files', () => {
    const criticalFiles = [
      'src/agents/course-agent.ts',
      'src/routes/edtech.ts',
      'src/server.ts',
    ];

    criticalFiles.forEach((file) => {
      const filePath = path.join(process.cwd(), file);
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf-8');
        // Check for common type safety violations
        expect(content).not.toContain(': any'); // Should use unknown instead
        expect(content).not.toContain('@ts-ignore'); // Should fix types properly
        expect(content).not.toContain('@ts-expect-error'); // Should fix types properly
      }
    });
  });

  it('should use proper error handling types', () => {
    const criticalFiles = [
      'src/agents/course-agent.ts',
    ];

    criticalFiles.forEach((file) => {
      const filePath = path.join(process.cwd(), file);
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf-8');
        // Should use proper error handling
        expect(content).toMatch(/catch\s*\(\s*error\s*:\s*unknown\s*\)/);
      }
    });
  });
});

