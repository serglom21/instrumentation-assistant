const express = require('express');
const Joi = require('joi');
const AIService = require('../services/aiService');
const TemplateService = require('../services/templateService');

const router = express.Router();
const aiService = new AIService();
const templateService = new TemplateService();

// Validation schemas
const analyzeCodeSchema = Joi.object({
  code: Joi.string().required().max(50000),
  language: Joi.string().required().valid('javascript', 'typescript', 'python', 'java', 'swift', 'go'),
  userIntent: Joi.string().required().max(1000)
});

const generateInstrumentationSchema = Joi.object({
  code: Joi.string().required().max(50000),
  language: Joi.string().required().valid('javascript', 'typescript', 'python', 'java', 'swift', 'go'),
  spanName: Joi.string().required().max(200),
  operation: Joi.string().required().max(100),
  attributes: Joi.array().items(
    Joi.object({
      key: Joi.string().required().max(100),
      value: Joi.alternatives().try(Joi.string(), Joi.number(), Joi.boolean()).required(),
      type: Joi.string().valid('string', 'number', 'boolean', 'array').default('string')
    })
  ).default([])
});

const getTemplateSchema = Joi.object({
  language: Joi.string().required().valid('javascript', 'typescript', 'python', 'java', 'swift', 'go')
});

// POST /api/instrumentation/analyze
// Analyze code and suggest instrumentation opportunities
router.post('/analyze', async (req, res) => {
  try {
    const { error, value } = analyzeCodeSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ 
        error: 'Validation error', 
        details: error.details.map(d => d.message) 
      });
    }

    const { code, language, userIntent } = value;

    // Get AI analysis
    const analysis = await aiService.analyzeCode(code, language, userIntent);

    // Get template suggestions
    const template = templateService.getTemplate(language);
    const commonOperations = templateService.getCommonOperations(language);

    res.json({
      success: true,
      data: {
        analysis,
        suggestions: {
          commonOperations,
          templateExamples: template,
          bestPractices: [
            'Use descriptive span names that indicate the business operation',
            'Include relevant context in custom attributes',
            'Set appropriate span status on success/failure',
            'Avoid creating too many nested spans for simple operations',
            'Use standard operation names when possible (http.client, db.query, etc.)'
          ]
        }
      }
    });
  } catch (error) {
    console.error('Analyze endpoint error:', error);
    res.status(500).json({ 
      error: 'Failed to analyze code',
      message: error.message 
    });
  }
});

// POST /api/instrumentation/generate
// Generate specific instrumentation code
router.post('/generate', async (req, res) => {
  try {
    const { error, value } = generateInstrumentationSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ 
        error: 'Validation error', 
        details: error.details.map(d => d.message) 
      });
    }

    const { code, language, spanName, operation, attributes } = value;

    // Generate using template service
    const templateResult = templateService.generateSpanCode(
      language, 
      spanName, 
      operation, 
      attributes, 
      code
    );

    // Get AI-enhanced version
    const aiEnhanced = await aiService.generateInstrumentation(
      code, 
      language, 
      spanName, 
      attributes, 
      operation
    );

    res.json({
      success: true,
      data: {
        templateBased: templateResult,
        aiEnhanced: aiEnhanced,
        metadata: {
          language,
          spanName,
          operation,
          attributeCount: attributes.length,
          generatedAt: new Date().toISOString()
        }
      }
    });
  } catch (error) {
    console.error('Generate endpoint error:', error);
    res.status(500).json({ 
      error: 'Failed to generate instrumentation',
      message: error.message 
    });
  }
});

// GET /api/instrumentation/templates/:language
// Get language-specific templates and examples
router.get('/templates/:language', (req, res) => {
  try {
    const { error, value } = getTemplateSchema.validate({ language: req.params.language });
    if (error) {
      return res.status(400).json({ 
        error: 'Invalid language', 
        details: error.details.map(d => d.message) 
      });
    }

    const { language } = value;
    const template = templateService.getTemplate(language);
    const commonOperations = templateService.getCommonOperations(language);
    const checkoutExample = templateService.generateCheckoutExample(language);

    res.json({
      success: true,
      data: {
        language,
        template,
        commonOperations,
        examples: {
          checkout: checkoutExample
        },
        documentation: {
          spanOperations: {
            'http.client': 'HTTP requests to external services',
            'db.query': 'Database operations',
            'custom': 'Custom business logic operations',
            'ui.interaction': 'User interface interactions',
            'function.call': 'Function or method calls',
            'cache': 'Cache operations',
            'file.process': 'File processing operations'
          },
          attributeNaming: [
            'Use dot notation for hierarchical attributes (e.g., "user.id", "order.total")',
            'Include units in numeric attributes (e.g., "response_time_ms", "file_size_bytes")',
            'Use consistent naming across your application',
            'Avoid including sensitive data in attributes'
          ]
        }
      }
    });
  } catch (error) {
    console.error('Templates endpoint error:', error);
    res.status(500).json({ 
      error: 'Failed to get templates',
      message: error.message 
    });
  }
});

// GET /api/instrumentation/examples
// Get common instrumentation examples across languages
router.get('/examples', (req, res) => {
  try {
    const languages = ['javascript', 'python', 'java', 'swift'];
    const examples = {};

    languages.forEach(lang => {
      examples[lang] = {
        checkout: templateService.generateCheckoutExample(lang),
        commonOperations: templateService.getCommonOperations(lang)
      };
    });

    res.json({
      success: true,
      data: {
        examples,
        useCases: [
          {
            name: 'E-commerce Checkout',
            description: 'Instrument checkout flow with payment processing, validation, and order creation',
            operations: ['function.call', 'validation', 'payment.process', 'db.create']
          },
          {
            name: 'API Request Processing',
            description: 'Monitor external API calls with retry logic and response handling',
            operations: ['http.client', 'custom', 'function.call']
          },
          {
            name: 'Database Operations',
            description: 'Track database queries, connection management, and data processing',
            operations: ['db.query', 'db.connection', 'function.call']
          },
          {
            name: 'File Processing',
            description: 'Monitor file uploads, processing, and transformations',
            operations: ['file.process', 'custom', 'function.call']
          }
        ]
      }
    });
  } catch (error) {
    console.error('Examples endpoint error:', error);
    res.status(500).json({ 
      error: 'Failed to get examples',
      message: error.message 
    });
  }
});

module.exports = router;