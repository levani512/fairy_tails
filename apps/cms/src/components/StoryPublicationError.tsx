'use client';

import { useFormFields, useFormSubmitted } from '@payloadcms/ui';

export function StoryPublicationError() {
  const submitted = useFormSubmitted();
  const field = useFormFields(([fields]) => fields.status);
  if (!submitted || field?.valid !== false || !field.errorMessage) return null;
  return (
    <div role="alert" className="story-publication-error">
      <strong>Story could not be published</strong>
      <p>{field.errorMessage}</p>
      <p>Fix this issue, or choose Draft to save your work.</p>
    </div>
  );
}
