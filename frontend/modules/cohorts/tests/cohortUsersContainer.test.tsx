import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';
import axios from 'axios';
import { createCache, resetCache } from '~/core/cache/helpers/cacheManager';

vi.mock('axios');
vi.mock('~/core/app/components/withRouter', () => ({
  default: (Component: any) => Component
}));

let capturedProps: any = null;
vi.mock('../components/cohortUsers', () => ({
  default: (props: any) => {
    capturedProps = props;
    return <div data-testid="cohort-users-stub" />;
  }
}));

import CohortUsersContainer from '../containers/cohortUsersContainer';

const Container = CohortUsersContainer as any;

const router = { params: { id: 'cohort-1' } };

describe('CohortUsersContainer', () => {
  beforeEach(async () => {
    capturedProps = null;
    resetCache('cohort');
    resetCache('cohortUsers');
    createCache({
      key: 'cohort',
      cache: { getInitialData: () => ({ _id: 'cohort-1', invites: [] }) },
      container: { props: {} }
    });
    vi.mocked(axios).mockReset();
    vi.mocked(axios).mockResolvedValue({ data: { users: [], totalPages: 3 } });
    await act(async () => {
      render(<Container router={router} />);
    });
  });

  it('starts on the first page', () => {
    expect(capturedProps.currentPage).toBe(1);
    expect(capturedProps.totalPages).toBe(3);
  });

  it('asks for the second page when the next arrow is clicked', async () => {
    await act(async () => {
      capturedProps.onPaginationClicked('up');
    });

    expect(axios).toHaveBeenLastCalledWith(expect.objectContaining({
      url: '/api/cohortUsers',
      params: { cohortId: 'cohort-1', currentPage: 2 }
    }));
    expect(capturedProps.currentPage).toBe(2);
  });
});
