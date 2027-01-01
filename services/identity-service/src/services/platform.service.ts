import { Company } from '../models/Company';
import { OnboardingRequest } from '../models/OnboardingRequest';
import { User } from '../models/User';

export interface PlatformStatsDto {
  totalCompanies: number;
  activeCompanies: number;
  suspendedCompanies: number;
  totalPlatformUsers: number;
  pendingOnboardingRequests: number;
  planBreakdown: {
    STARTER: number;
    GROWTH: number;
    ENTERPRISE: number;
  };
}

// aggregates live tenant, user, plan, and pending request counts for platform admin
export async function getPlatformStats(): Promise<PlatformStatsDto> {
  const [
    totalCompanies,
    suspendedCompanies,
    totalPlatformUsers,
    pendingOnboardingRequests,
    starterCount,
    growthCount,
    enterpriseCount,
  ] = await Promise.all([
    Company.countDocuments(),
    Company.countDocuments({ status: 'SUSPENDED' }),
    User.countDocuments({ role: { $ne: 'SUPER_ADMIN' } }),
    OnboardingRequest.countDocuments({ status: 'PENDING' }),
    Company.countDocuments({ plan: { $in: ['STARTER', null] } }),
    Company.countDocuments({ plan: 'GROWTH' }),
    Company.countDocuments({ plan: 'ENTERPRISE' }),
  ]);

  return {
    totalCompanies,
    activeCompanies: Math.max(0, totalCompanies - suspendedCompanies),
    suspendedCompanies,
    totalPlatformUsers,
    pendingOnboardingRequests,
    planBreakdown: {
      STARTER: starterCount,
      GROWTH: growthCount,
      ENTERPRISE: enterpriseCount,
    },
  };
}
