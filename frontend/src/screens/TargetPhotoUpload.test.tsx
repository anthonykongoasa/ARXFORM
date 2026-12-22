import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeAll, describe, expect, it } from 'vitest';
import TargetPhotoUpload from './TargetPhotoUpload';

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
});

describe('TargetPhotoUpload', () => {
  it('switches from choosing a target picture to choosing a replacement', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <TargetPhotoUpload
          id="target-photo"
          imageUploaded={false}
          analyzing={false}
          onChange={() => {}}
        />,
      );
    });
    expect(container.textContent).toContain('Choose a target picture');

    act(() => {
      root.render(
        <TargetPhotoUpload
          id="target-photo"
          imageUploaded
          analyzing={false}
          onChange={() => {}}
        />,
      );
    });
    expect(container.textContent).toContain('Choose a new picture');

    act(() => root.unmount());
    container.remove();
  });
});
