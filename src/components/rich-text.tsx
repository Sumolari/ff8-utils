import { type ComponentChildren, type ComponentType, Fragment } from 'preact';

/** The text with a component or a text in the place of each `{name}`. */
export function RichText({
  text,
  values,
  Text,
}: {
  text: string;
  values: Record<string, ComponentChildren>;
  /** Shows the parts between the values. */
  Text?: ComponentType<{ text: string }>;
}) {
  const parts = text.split(/\{(\w+)\}/);
  return (
    <>
      {parts.map((part, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a text do not move.
        <Fragment key={index}>
          {index % 2 ? values[part] : Text ? <Text text={part} /> : part}
        </Fragment>
      ))}
    </>
  );
}
