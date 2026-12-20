import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';

import { User, UserStatus } from '../users/entities/user.entity';
import {
  Organization,
  OrganizationStatus,
} from './entities/organization.entity';
import {
  OrganizationMember,
  OrganizationMemberRole,
  OrganizationMemberStatus,
} from './entities/organization-member.entity';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { OrganizationsService } from './organizations.service';

describe('OrganizationsService', () => {
  let service: OrganizationsService;

  const transactionMock = jest.fn();

  const userRepository = {
    findOne: jest.fn(),
  };

  const organizationRepository = {
    create: jest.fn(),
    save: jest.fn(),
  };

  const memberRepository = {
    create: jest.fn(),
    save: jest.fn(),
  };

  const manager = {
    getRepository: jest.fn(),
  };

  const dataSource = {
    transaction: transactionMock,
  } as unknown as DataSource;

  const userId = 'user-uuid-1';

  const input: CreateOrganizationDto = {
    name: 'WorkSpace',
    slug: 'workspace',
    description: 'Project management platform',
  };

  const activeUser = {
    id: userId,
    status: UserStatus.ACTIVE,
    emailVerifiedAt: new Date('2026-01-01T10:00:00.000Z'),
  } as User;

  const savedOrganization = {
    id: 'organization-uuid-1',
    name: 'WorkSpace',
    slug: 'workspace',
    description: 'Project management platform',
    status: OrganizationStatus.ACTIVE,
    createdAt: new Date('2026-01-02T10:00:00.000Z'),
  } as Organization;

  const savedOwnerMembership = {
    id: 'membership-uuid-1',
    userId,
    organizationId: savedOrganization.id,
    role: OrganizationMemberRole.OWNER,
    status: OrganizationMemberStatus.ACTIVE,
  } as OrganizationMember;

  beforeEach(() => {
    jest.clearAllMocks();

    manager.getRepository.mockImplementation((entity: unknown) => {
      if (entity === User) return userRepository;
      if (entity === Organization) return organizationRepository;
      if (entity === OrganizationMember) return memberRepository;

      throw new Error('Unexpected repository');
    });
    transactionMock.mockImplementation(
      async (callback: (manager: EntityManager) => Promise<unknown>) =>
        callback(manager as unknown as EntityManager),
    );

    userRepository.findOne.mockResolvedValue(activeUser);

    organizationRepository.create.mockImplementation(
      (data: Partial<Organization>) => data,
    );
    organizationRepository.save.mockResolvedValue(savedOrganization);

    memberRepository.create.mockImplementation(
      (data: Partial<OrganizationMember>) => data,
    );
    memberRepository.save.mockResolvedValue(savedOwnerMembership);

    service = new OrganizationsService(dataSource);
  });

  it('should create an organization and its owner membership', async () => {
    const result = await service.create(userId, input);

    expect(transactionMock).toHaveBeenCalledTimes(1);

    expect(userRepository.findOne).toHaveBeenCalledWith({
      where: { id: userId },
      lock: { mode: 'pessimistic_read' },
    });

    expect(organizationRepository.create).toHaveBeenCalledWith({
      name: input.name,
      slug: input.slug,
      description: input.description,
    });

    expect(organizationRepository.save).toHaveBeenCalledTimes(1);

    expect(memberRepository.create).toHaveBeenCalledWith({
      userId,
      organizationId: savedOrganization.id,
      role: OrganizationMemberRole.OWNER,
      status: OrganizationMemberStatus.ACTIVE,
    });

    expect(memberRepository.save).toHaveBeenCalledTimes(1);

    expect(result).toEqual({
      id: savedOrganization.id,
      name: savedOrganization.name,
      slug: savedOrganization.slug,
      description: savedOrganization.description,
      status: savedOrganization.status,
      createdAt: savedOrganization.createdAt,
      owner: {
        membershipId: savedOwnerMembership.id,
        userId,
        role: OrganizationMemberRole.OWNER,
        status: OrganizationMemberStatus.ACTIVE,
      },
    });
  });

  it('should normalize organization input before saving', async () => {
    await service.create(userId, {
      name: '  WorkSpace  ',
      slug: '  WorkSpace  ',
      description: '  Project management platform  ',
    });

    expect(organizationRepository.create).toHaveBeenCalledWith({
      name: 'WorkSpace',
      slug: 'workspace',
      description: 'Project management platform',
    });
  });

  it('should reject when the user does not exist', async () => {
    userRepository.findOne.mockResolvedValue(null);

    await expect(service.create(userId, input)).rejects.toThrow(
      NotFoundException,
    );

    expect(organizationRepository.save).not.toHaveBeenCalled();
    expect(memberRepository.save).not.toHaveBeenCalled();
  });

  it('should reject when the user is not active', async () => {
    userRepository.findOne.mockResolvedValue({
      ...activeUser,
      status: UserStatus.SUSPENDED,
    });

    await expect(service.create(userId, input)).rejects.toThrow(
      BadRequestException,
    );

    expect(organizationRepository.save).not.toHaveBeenCalled();
  });

  it('should reject when the user email is not verified', async () => {
    userRepository.findOne.mockResolvedValue({
      ...activeUser,
      emailVerifiedAt: null,
    });

    await expect(service.create(userId, input)).rejects.toThrow(
      BadRequestException,
    );

    expect(organizationRepository.save).not.toHaveBeenCalled();
  });

  it('should convert duplicate organization slug error to ConflictException', async () => {
    const driverError = Object.assign(
      new Error('Duplicate organization slug'),
      {
        code: '23505',
        constraint: 'uq_organizations_slug',
      },
    );

    organizationRepository.save.mockRejectedValue(
      new QueryFailedError('INSERT INTO organizations', [], driverError),
    );

    await expect(service.create(userId, input)).rejects.toThrow(
      ConflictException,
    );

    expect(memberRepository.save).not.toHaveBeenCalled();
  });

  it('should propagate unexpected database errors', async () => {
    const databaseError = new Error('Database connection failed');

    organizationRepository.save.mockRejectedValue(databaseError);

    await expect(service.create(userId, input)).rejects.toBe(databaseError);
  });

  it('should propagate owner membership save errors', async () => {
    const membershipError = new Error('Failed to create owner membership');

    memberRepository.save.mockRejectedValue(membershipError);

    await expect(service.create(userId, input)).rejects.toBe(membershipError);

    expect(organizationRepository.save).toHaveBeenCalledTimes(1);
    expect(memberRepository.save).toHaveBeenCalledTimes(1);
  });
});
