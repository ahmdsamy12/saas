import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),

  PORT: Joi.number().port().default(3000),

  JWT_SECRET: Joi.string().min(32).required(),

  JWT_ACCESS_TOKEN_EXPIRES_IN: Joi.string().default('20m'),

  JWT_REFRESH_TOKEN_EXPIRES_IN: Joi.string().default('7d'),

  // Email / SMTP
  EMAIL_HOST: Joi.string().default('localhost'),

  EMAIL_PORT: Joi.number().port().default(1025),

  EMAIL_SECURE: Joi.boolean().default(false),

  EMAIL_USER: Joi.string().allow('').default(''),

  EMAIL_PASSWORD: Joi.string().allow('').default(''),

  EMAIL_FROM: Joi.string().email().default('no-reply@example.com'),

  APP_URL: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .default('http://localhost:5173'),
});
