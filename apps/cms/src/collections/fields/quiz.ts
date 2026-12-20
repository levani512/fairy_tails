import type { Field } from 'payload';

import { row } from './common';

export const storyQuiz: Field = {
  type: 'collapsible',
  label: 'Story Quiz',
  admin: { initCollapsed: true },
  fields: [
    {
      name: 'quiz',
      label: 'Questions',
      type: 'array',
      maxRows: 50,
      labels: { singular: 'Question', plural: 'Questions' },
      admin: {
        description:
          'Leave answers empty for an open-ended question, or add 2–6 answers with exactly one correct answer. Questions are shown in this order in every story language.',
      },
      fields: [
        { name: 'question', type: 'textarea', required: true },
        {
          name: 'answers',
          type: 'array',
          maxRows: 6,
          labels: { singular: 'Answer', plural: 'Answers' },
          admin: {
            components: {
              beforeInput: [
                '/src/components/QuizCorrectAnswer#QuizAnswerSelection',
              ],
            },
          },
          validate: (value: any) => {
            if (value == null || (Array.isArray(value) && value.length === 0))
              return true;
            if (!Array.isArray(value) || value.length < 2 || value.length > 6)
              return 'Add between 2 and 6 answers.';
            if (value.some((a: any) => !a.text?.trim()))
              return 'Every answer needs text.';
            return (
              value.filter((a: any) => a.correct).length === 1 ||
              'Mark exactly one correct answer.'
            );
          },
          fields: [
            row([
              {
                name: 'text',
                label: 'Answer',
                type: 'text',
                required: true,
              },
              {
                name: 'correct',
                label: 'Correct answer',
                type: 'checkbox',
                defaultValue: false,
                admin: {
                  components: {
                    Field:
                      '/src/components/QuizCorrectAnswer#QuizCorrectAnswer',
                  },
                },
              },
            ]),
          ],
        },
        {
          name: 'explanation',
          label: 'Explanation (optional)',
          type: 'textarea',
          admin: {
            description: 'Shown after the child checks their answer.',
          },
        },
      ],
    },
  ],
};
