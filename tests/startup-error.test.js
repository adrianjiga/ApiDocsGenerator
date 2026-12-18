import { describe, expect, it } from 'vitest';
import { startupErrorMessage } from '../src/startup-error.js';

describe('startupErrorMessage', () => {
  it('explains how to install a missing parser binary', () => {
    const message = startupErrorMessage(
      new Error(
        'Cannot find native binding. npm has a bug related to optional dependencies.',
      ),
    );
    expect(message).toContain(`${process.platform}-${process.arch}`);
    expect(message).toContain('--omit=optional');
    expect(message).not.toContain('npm has a bug');
  });

  it('reports any other error as it is', () => {
    expect(startupErrorMessage(new Error('Unexpected token'))).toBe(
      'Error: Unexpected token',
    );
  });

  it('accepts a thrown value that is not an Error', () => {
    expect(startupErrorMessage('boom')).toBe('Error: boom');
  });
});
