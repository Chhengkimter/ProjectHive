import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateMilestoneDto } from './create-milestone.dto.js';

export class UpdateMilestoneDto extends PartialType(
  OmitType(CreateMilestoneDto, ['projectId'] as const),
) {}
