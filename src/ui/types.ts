/** A part's props with a plain string `className`, so wrappers can add their own class. */
export type Styled<Props> = Omit<Props, "className"> & { className?: string };
