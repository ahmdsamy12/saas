import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { CreateOrganizationDto } from './create-organization.dto';

describe('CreateOrganizationDto', () => {
  async function validateDto(input: object) {
    const dto = plainToInstance(CreateOrganizationDto, input);
    const errors = await validate(dto);

    return { dto, errors };
  }

  it('should accept valid organization data', async () => {
    const { dto, errors } = await validateDto({
      name: 'WorkSpace',
      slug: 'workspace',
      description: 'Project management platform',
    });

    expect(errors).toHaveLength(0);
    expect(dto.name).toBe('WorkSpace');
    expect(dto.slug).toBe('workspace');
  });

  it('should trim organization name', async () => {
    const { dto, errors } = await validateDto({
      name: '  WorkSpace  ',
      slug: 'workspace',
    });

    expect(errors).toHaveLength(0);
    expect(dto.name).toBe('WorkSpace');
  });

  it('should convert slug to lowercase', async () => {
    const { dto, errors } = await validateDto({
      name: 'WorkSpace',
      slug: '  WorkSpace  ',
    });

    expect(errors).toHaveLength(0);
    expect(dto.slug).toBe('workspace');
  });

  it('should reject a name shorter than 2 characters', async () => {
    const { errors } = await validateDto({
      name: 'A',
      slug: 'workspace',
    });

    expect(errors.some((error) => error.property === 'name')).toBe(true);
  });

  it('should reject an invalid slug', async () => {
    const { errors } = await validateDto({
      name: 'WorkSpace',
      slug: 'my_workspace',
    });

    expect(errors.some((error) => error.property === 'slug')).toBe(true);
  });

  it('should accept organization data without description', async () => {
    const { errors } = await validateDto({
      name: 'WorkSpace',
      slug: 'workspace',
    });

    expect(errors).toHaveLength(0);
  });

  it('should reject a description longer than 2000 characters', async () => {
    const { errors } = await validateDto({
      name: 'WorkSpace',
      slug: 'workspace',
      description: 'a'.repeat(2001),
    });

    expect(errors.some((error) => error.property === 'description')).toBe(true);
  });

  it('should reject a non-string organization name', async () => {
    const { errors } = await validateDto({
      name: 123,
      slug: 'workspace',
    });

    expect(errors.some((error) => error.property === 'name')).toBe(true);
  });
});
