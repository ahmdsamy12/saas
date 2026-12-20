import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { User } from '../../users/entities/user.entity';
import { Organization } from './organization.entity';

export enum OrganizationMemberRole {
  OWNER = 'OWNER',
  ADMIN = 'ADMIN',
  MEMBER = 'MEMBER',
  GUEST = 'GUEST',
}

export enum OrganizationMemberStatus {
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  LEFT = 'LEFT',
}

@Entity({ name: 'organization_members' })
// A user can have only one current membership
// in the same organization.
@Index('uq_active_org_membership', ['userId', 'organizationId'], {
  unique: true,
  where: `"status" IN ('ACTIVE', 'SUSPENDED')`,
})
@Index('idx_organization_members_organization_status', [
  'organizationId',
  'status',
])
@Index('idx_organization_members_user', ['userId'])
@Index('uq_active_organization_owner', ['organizationId'], {
  unique: true,
  where: `"role" = 'OWNER' AND "status" IN ('ACTIVE', 'SUSPENDED')`,
})
export class OrganizationMember {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    name: 'user_id',
    type: 'uuid',
  })
  userId: string;

  @ManyToOne(() => User, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({
    name: 'organization_id',
    type: 'uuid',
  })
  organizationId: string;

  @ManyToOne(() => Organization, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'organization_id' })
  organization: Organization;

  @Column({
    type: 'enum',
    enum: OrganizationMemberRole,
    enumName: 'organization_members_role_enum',
    default: OrganizationMemberRole.MEMBER,
  })
  role: OrganizationMemberRole;

  @Column({
    type: 'enum',
    enum: OrganizationMemberStatus,
    enumName: 'organization_members_status_enum',
    default: OrganizationMemberStatus.ACTIVE,
  })
  status: OrganizationMemberStatus;

  @Column({
    name: 'joined_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  joinedAt: Date;

  @Column({
    name: 'left_at',
    type: 'timestamptz',
    nullable: true,
  })
  leftAt: Date | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamptz',
  })
  updatedAt: Date;
}
