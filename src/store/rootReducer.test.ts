import { logoutAction } from '@/domain/auth/store/async-actions/AuthAsyncActions';
import { fetchAssessmentAction } from '@/domain/notes/store/async-actions/AssessmentAsyncActions';
import { rootReducer } from '@/store/rootReducer';

describe('rootReducer', () => {
  it('puts patient data back to its starting state on logout', () => {
    const initial = rootReducer(undefined, { type: 'init' });
    const edited = rootReducer(initial, fetchAssessmentAction.pending('request-id', { id: 'n1' }));
    expect(edited.assessments.notes.n1).toBeDefined();

    const signedOut = rootReducer(edited, logoutAction.fulfilled(undefined, 'request-id'));

    expect(signedOut.assessments).toEqual(initial.assessments);
    expect(signedOut.preferences).toBe(edited.preferences);
  });
});
