export const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Solvrex API',
    version: '1.0.0',
    description:
      'API for storing knowledge base embeddings (Sarvam embeddinggemma-2 + pgvector) and answering visitor queries via Sarvam AI.',
  },
  servers: [
    {
      url: '/',
      description: 'Current server',
    },
  ],
  tags: [
    { name: 'Health', description: 'Server health check' },
    { name: 'Embeddings', description: 'Knowledge base ingestion' },
    { name: 'Query', description: 'RAG chat endpoints powered by Sarvam AI' },
  ],
  paths: {
    '/': {
      get: {
        tags: ['Health'],
        summary: 'Check server status',
        responses: {
          '200': {
            description: 'Server is running',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string', example: 'Server is running' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/embeddings': {
      post: {
        tags: ['Embeddings'],
        summary: 'Generate and store embeddings',
        description:
          'Generates a 768-dimension embedding vector for the input text using Sarvam AI (embeddinggemma-2) and stores it in PostgreSQL (knowledge_chunks). Clears the cached query responses.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/TextInputRequest' },
              example: {
                input: 'Solvrex is a business enablement and technology consulting company based in India.',
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Embedding generated and stored successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: {
                      type: 'string',
                      example: 'Embeddings generated and stored successfully',
                    },
                    embeddings: {
                      type: 'array',
                      items: { type: 'number' },
                    },
                    id: {
                      type: 'integer',
                      example: 1,
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Missing or invalid input',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
          '500': {
            description: 'Internal server error',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/query': {
      post: {
        tags: ['Query'],
        summary: 'Ask a question (JSON response)',
        description:
          'Retrieves the top 3 matching chunks from pgvector and generates a customer-facing answer using Sarvam AI (sarvam-105b-conversations). Uses an in-memory LRU cache for repeated queries.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/TextInputRequest' },
              example: {
                input: 'Tell me about Solvrex',
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Generated answer',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    answer: {
                      type: 'string',
                      example: 'Solvrex is a business enablement and technology consulting company based in India.',
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Missing or invalid input',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
          '500': {
            description: 'Internal server error',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
    },
   
  },
  components: {
    schemas: {
      TextInputRequest: {
        type: 'object',
        required: ['input'],
        properties: {
          input: {
            type: 'string',
            minLength: 1,
            description: 'Text to embed or question to answer',
          },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: { type: 'string', example: 'Input string is required' },
        },
      },
    },
  },
};
