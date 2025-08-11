const express = require('express');
const Joi = require('joi');

const router = express.Router();

// Validation schemas
const validateCodeSchema = Joi.object({
  code: Joi.string().required().max(50000),
  language: Joi.string().required().valid('javascript', 'typescript', 'python', 'java', 'swift', 'go')
});

// POST /api/analysis/validate
// Validate code syntax and structure
router.post('/validate', (req, res) => {
  try {
    const { error, value } = validateCodeSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ 
        error: 'Validation error', 
        details: error.details.map(d => d.message) 
      });
    }

    const { code, language } = value;

    // Basic code analysis
    const analysis = analyzeCodeStructure(code, language);

    res.json({
      success: true,
      data: analysis
    });
  } catch (error) {
    console.error('Validate endpoint error:', error);
    res.status(500).json({ 
      error: 'Failed to validate code',
      message: error.message 
    });
  }
});

// GET /api/analysis/patterns/:language
// Get common patterns and antipatterns for a language
router.get('/patterns/:language', (req, res) => {
  try {
    const language = req.params.language;
    const patterns = getLanguagePatterns(language);

    res.json({
      success: true,
      data: patterns
    });
  } catch (error) {
    console.error('Patterns endpoint error:', error);
    res.status(500).json({ 
      error: 'Failed to get patterns',
      message: error.message 
    });
  }
});

function analyzeCodeStructure(code, language) {
  const lines = code.split('\n');
  const analysis = {
    lineCount: lines.length,
    characterCount: code.length,
    functions: [],
    classes: [],
    imports: [],
    complexity: 'low',
    suggestions: []
  };

  // Language-specific analysis
  switch (language.toLowerCase()) {
    case 'javascript':
    case 'typescript':
      analysis.functions = extractJSFunctions(code);
      analysis.classes = extractJSClasses(code);
      analysis.imports = extractJSImports(code);
      break;
    case 'python':
      analysis.functions = extractPythonFunctions(code);
      analysis.classes = extractPythonClasses(code);
      analysis.imports = extractPythonImports(code);
      break;
    case 'java':
      analysis.functions = extractJavaFunctions(code);
      analysis.classes = extractJavaClasses(code);
      analysis.imports = extractJavaImports(code);
      break;
    case 'swift':
      analysis.functions = extractSwiftFunctions(code);
      analysis.classes = extractSwiftClasses(code);
      analysis.imports = extractSwiftImports(code);
      break;
    case 'go':
      analysis.functions = extractGoFunctions(code);
      analysis.classes = []; // Go doesn't have classes
      analysis.imports = extractGoImports(code);
      break;
  }

  // Determine complexity
  if (analysis.functions.length > 10 || lines.length > 200) {
    analysis.complexity = 'high';
  } else if (analysis.functions.length > 5 || lines.length > 100) {
    analysis.complexity = 'medium';
  }

  // Generate suggestions
  analysis.suggestions = generateSuggestions(analysis, language);

  return analysis;
}

function extractJSFunctions(code) {
  const functionRegex = /(?:function\s+(\w+)|(\w+)\s*[:=]\s*(?:async\s+)?(?:function|\(.*?\)\s*=>)|\b(\w+)\s*\(.*?\)\s*\{)/g;
  const functions = [];
  let match;

  while ((match = functionRegex.exec(code)) !== null) {
    const name = match[1] || match[2] || match[3];
    if (name) {
      functions.push({
        name,
        type: 'function',
        line: code.substring(0, match.index).split('\n').length
      });
    }
  }

  return functions;
}

function extractJSClasses(code) {
  const classRegex = /class\s+(\w+)/g;
  const classes = [];
  let match;

  while ((match = classRegex.exec(code)) !== null) {
    classes.push({
      name: match[1],
      type: 'class',
      line: code.substring(0, match.index).split('\n').length
    });
  }

  return classes;
}

function extractJSImports(code) {
  const importRegex = /(?:import.*?from\s+['"](.+?)['"]|import\s+['"](.+?)['"]|require\(['"](.+?)['"]\))/g;
  const imports = [];
  let match;

  while ((match = importRegex.exec(code)) !== null) {
    const module = match[1] || match[2] || match[3];
    if (module) {
      imports.push(module);
    }
  }

  return imports;
}

function extractPythonFunctions(code) {
  const functionRegex = /def\s+(\w+)\s*\(/g;
  const functions = [];
  let match;

  while ((match = functionRegex.exec(code)) !== null) {
    functions.push({
      name: match[1],
      type: 'function',
      line: code.substring(0, match.index).split('\n').length
    });
  }

  return functions;
}

function extractPythonClasses(code) {
  const classRegex = /class\s+(\w+)/g;
  const classes = [];
  let match;

  while ((match = classRegex.exec(code)) !== null) {
    classes.push({
      name: match[1],
      type: 'class',
      line: code.substring(0, match.index).split('\n').length
    });
  }

  return classes;
}

function extractPythonImports(code) {
  const importRegex = /(?:from\s+(\S+)\s+import|import\s+(\S+))/g;
  const imports = [];
  let match;

  while ((match = importRegex.exec(code)) !== null) {
    const module = match[1] || match[2];
    if (module) {
      imports.push(module);
    }
  }

  return imports;
}

function extractJavaFunctions(code) {
  const methodRegex = /(?:public|private|protected)?\s*(?:static)?\s*(?:\w+\s+)?(\w+)\s*\([^)]*\)\s*\{/g;
  const functions = [];
  let match;

  while ((match = methodRegex.exec(code)) !== null) {
    functions.push({
      name: match[1],
      type: 'method',
      line: code.substring(0, match.index).split('\n').length
    });
  }

  return functions;
}

function extractJavaClasses(code) {
  const classRegex = /(?:public\s+)?class\s+(\w+)/g;
  const classes = [];
  let match;

  while ((match = classRegex.exec(code)) !== null) {
    classes.push({
      name: match[1],
      type: 'class',
      line: code.substring(0, match.index).split('\n').length
    });
  }

  return classes;
}

function extractJavaImports(code) {
  const importRegex = /import\s+(?:static\s+)?([^;]+);/g;
  const imports = [];
  let match;

  while ((match = importRegex.exec(code)) !== null) {
    imports.push(match[1]);
  }

  return imports;
}

function extractSwiftFunctions(code) {
  const functionRegex = /func\s+(\w+)\s*\(/g;
  const functions = [];
  let match;

  while ((match = functionRegex.exec(code)) !== null) {
    functions.push({
      name: match[1],
      type: 'function',
      line: code.substring(0, match.index).split('\n').length
    });
  }

  return functions;
}

function extractSwiftClasses(code) {
  const classRegex = /(?:class|struct)\s+(\w+)/g;
  const classes = [];
  let match;

  while ((match = classRegex.exec(code)) !== null) {
    classes.push({
      name: match[1],
      type: match[0].startsWith('class') ? 'class' : 'struct',
      line: code.substring(0, match.index).split('\n').length
    });
  }

  return classes;
}

function extractSwiftImports(code) {
  const importRegex = /import\s+(\w+)/g;
  const imports = [];
  let match;

  while ((match = importRegex.exec(code)) !== null) {
    imports.push(match[1]);
  }

  return imports;
}

function extractGoFunctions(code) {
  const functionRegex = /func\s+(?:\(\w+\s+\*?\w+\)\s+)?(\w+)\s*\(/g;
  const functions = [];
  let match;

  while ((match = functionRegex.exec(code)) !== null) {
    functions.push({
      name: match[1],
      type: 'function',
      line: code.substring(0, match.index).split('\n').length
    });
  }

  return functions;
}

function extractGoImports(code) {
  const importRegex = /import\s+(?:\(([^)]+)\)|"([^"]+)")/g;
  const imports = [];
  let match;

  while ((match = importRegex.exec(code)) !== null) {
    if (match[1]) {
      // Multi-line import
      const multiImports = match[1].split('\n').map(line => {
        const trimmed = line.trim();
        const packageMatch = trimmed.match(/"([^"]+)"/);
        return packageMatch ? packageMatch[1] : null;
      }).filter(Boolean);
      imports.push(...multiImports);
    } else if (match[2]) {
      // Single import
      imports.push(match[2]);
    }
  }

  return imports;
}

function generateSuggestions(analysis, language) {
  const suggestions = [];

  // Function-based suggestions
  if (analysis.functions.length > 0) {
    suggestions.push({
      type: 'instrumentation',
      message: `Found ${analysis.functions.length} functions that could benefit from custom spans`,
      functions: analysis.functions.slice(0, 5).map(f => f.name)
    });
  }

  // Complexity-based suggestions
  if (analysis.complexity === 'high') {
    suggestions.push({
      type: 'performance',
      message: 'High complexity code detected. Consider breaking down into smaller functions for better observability'
    });
  }

  // Language-specific suggestions
  switch (language.toLowerCase()) {
    case 'javascript':
    case 'typescript':
      if (analysis.imports.some(imp => imp.includes('fetch') || imp.includes('axios'))) {
        suggestions.push({
          type: 'http',
          message: 'HTTP client detected. Add spans for external API calls'
        });
      }
      break;
    case 'python':
      if (analysis.imports.some(imp => imp.includes('requests') || imp.includes('urllib'))) {
        suggestions.push({
          type: 'http',
          message: 'HTTP library detected. Consider instrumenting external API calls'
        });
      }
      break;
    case 'java':
      if (analysis.imports.some(imp => imp.includes('HttpClient') || imp.includes('OkHttp'))) {
        suggestions.push({
          type: 'http',
          message: 'HTTP client detected. Add spans for external service calls'
        });
      }
      break;
  }

  return suggestions;
}

function getLanguagePatterns(language) {
  const patterns = {
    javascript: {
      best_practices: [
        'Use async/await with Sentry.startSpan for asynchronous operations',
        'Wrap HTTP requests in spans with appropriate operation names',
        'Add custom attributes for business context',
        'Use span.setStatus() to indicate success/failure'
      ],
      antipatterns: [
        'Creating spans for every small function call',
        'Not setting span status on errors',
        'Missing custom attributes for debugging context',
        'Nesting spans too deeply without purpose'
      ],
      common_operations: ['http.client', 'db.query', 'function.call', 'ui.interaction']
    },
    python: {
      best_practices: [
        'Use context managers (with statement) for span management',
        'Set span data with descriptive keys',
        'Handle exceptions within span context',
        'Use appropriate span operations for different activities'
      ],
      antipatterns: [
        'Not using context managers for automatic span cleanup',
        'Forgetting to set span status on exceptions',
        'Creating spans without meaningful names',
        'Missing import statements for sentry_sdk'
      ],
      common_operations: ['http.client', 'db.query', 'function.call', 'file.process']
    },
    java: {
      best_practices: [
        'Always call span.finish() in finally blocks',
        'Set span status appropriately',
        'Use try-with-resources when possible',
        'Add contextual data with setData()'
      ],
      antipatterns: [
        'Forgetting to call span.finish()',
        'Not handling exceptions in spans',
        'Creating spans without proper cleanup',
        'Missing proper import statements'
      ],
      common_operations: ['http.client', 'db.query', 'function.call', 'cache']
    },
    swift: {
      best_practices: [
        'Use defer statements to ensure spans are finished',
        'Set span data for debugging context',
        'Handle errors with proper span status',
        'Use descriptive span names and operations'
      ],
      antipatterns: [
        'Not calling span.finish()',
        'Missing error handling in spans',
        'Creating spans without meaningful context',
        'Forgetting to import Sentry'
      ],
      common_operations: ['http.client', 'ui.interaction', 'function.call', 'network']
    },
    go: {
      best_practices: [
        'Use defer span.Finish() for automatic cleanup',
        'Pass context through function calls',
        'Set span data for debugging information',
        'Use proper error handling with span status'
      ],
      antipatterns: [
        'Not using defer for span cleanup',
        'Missing context propagation',
        'Creating spans without setting status',
        'Forgetting span.Finish() calls'
      ],
      common_operations: ['http.client', 'db.query', 'function.call', 'grpc']
    }
  };

  return patterns[language.toLowerCase()] || patterns.javascript;
}

module.exports = router;