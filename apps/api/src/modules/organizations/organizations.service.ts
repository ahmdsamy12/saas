import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DataSource, QueryFailedError } from 'typeorm';

import { User, UserStatus } from '../users/entities/user.entity';

import { Organization } from './entities/organization.entity';

import {
  OrganizationMember,
  OrganizationMemberRole,
  OrganizationMemberStatus,
} from './entities/organization-member.entity';
import { CreateOrganizationDto } from './dto/create-organization.dto';

@Injectable()
export class OrganizationsService {
  constructor(private readonly dataSource: DataSource) {}

  async create(userId: string, input: CreateOrganizationDto) {
    const name = input.name?.trim();
    const slug = input.slug?.trim().toLowerCase();
    const description = input.description?.trim() || null;

    if (!name || !slug) {
      throw new BadRequestException('Organization name and slug are required.');
    }

    if (name.length > 150) {
      throw new BadRequestException(
        'Organization name cannot exceed 150 characters.',
      );
    }

    if (slug.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new BadRequestException('Invalid organization slug.');
    }

    try {
      return await this.dataSource.transaction(async (manager) => {
        const userRepository = manager.getRepository(User);
        const organizationRepository = manager.getRepository(Organization);
        const memberRepository = manager.getRepository(OrganizationMember);

        // 1. Verify the user exists and is eligible.
        const user = await userRepository.findOne({
          where: { id: userId },
          lock: { mode: 'pessimistic_read' },
        });

        if (!user) {
          throw new NotFoundException('User not found.');
        }

        if (user.status !== UserStatus.ACTIVE) {
          throw new BadRequestException(
            'Only active users can create organizations.',
          );
        }

        if (!user.emailVerifiedAt) {
          throw new BadRequestException('Email verification is required.');
        }

        // 2. Create the organization.
        const organization = organizationRepository.create({
          name,
          slug,
          description,
        });

        const savedOrganization =
          await organizationRepository.save(organization);

        // 3. Create the owner membership.
        const ownerMembership = memberRepository.create({
          userId: user.id,
          organizationId: savedOrganization.id,
          role: OrganizationMemberRole.OWNER,
          status: OrganizationMemberStatus.ACTIVE,
        });

        await memberRepository.save(ownerMembership);

        // 4. Return the created organization.
        return {
          id: savedOrganization.id,
          name: savedOrganization.name,
          slug: savedOrganization.slug,
          description: savedOrganization.description,
          status: savedOrganization.status,
          createdAt: savedOrganization.createdAt,
          owner: {
            membershipId: ownerMembership.id,
            userId: ownerMembership.userId,
            role: ownerMembership.role,
            status: ownerMembership.status,
          },
        };
      });
    } catch (error) {
      const driverError = (
        error instanceof QueryFailedError ? error.driverError : null
      ) as { code?: string; constraint?: string } | null;

      if (
        driverError?.code === '23505' &&
        driverError.constraint === 'uq_organizations_slug'
      ) {
        throw new ConflictException(
          'An organization with this slug already exists.',
        );
      }

      throw error;
    }
  }
}
