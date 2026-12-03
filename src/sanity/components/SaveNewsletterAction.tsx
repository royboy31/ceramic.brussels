import type { DocumentActionComponent } from 'sanity';

/**
 * Newsletters: Sanity's own Publish, worded "Save newsletter" (Kamindu,
 * 2026-12-03). For a newsletter, publishing only saves it - nothing goes to
 * a reader until Send in the Mailchimp pane - and "Publish" read as sending
 * it (Roy saw a newsletter marked as gone out right after publishing; that
 * came from an earlier send, not the publish). Behaviour is unchanged.
 */
export function saveNewsletterAction(publish: DocumentActionComponent): DocumentActionComponent {
  const Save: DocumentActionComponent = (props) => {
    const result = publish(props);
    if (!result) return result;
    const label = String(result.label ?? '');
    return {
      ...result,
      label: /ing/i.test(label) ? 'Saving…' : /ed$/i.test(label) ? 'Saved' : 'Save newsletter',
    };
  };
  Save.action = 'publish';
  return Save;
}
