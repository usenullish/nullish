import {
  type JournalEntry,
  type JournalLinePostings,
  JournalLines,
} from "~/components/journal/form/_journal-lines";

export interface PostingLine {
  line: JournalLinePostings;
  vat: boolean;
}

export const postingLines = ({ entry, postings, vatPostings }: JournalEntry): PostingLine[] => {
  const userLines = JournalLines.create({ journalEntry: { entry, postings, vatPostings } }).pair();

  const vatLines = JournalLines.create({
    journalEntry: {
      entry,
      postings: postings.filter(({ id }) =>
        vatPostings.some(({ vatPostingId }) => vatPostingId === id),
      ),
      vatPostings: [],
    },
  }).pair();

  return [
    ...userLines.map((line) => ({ line, vat: false })),
    ...vatLines.map((line) => ({ line, vat: true })),
  ];
};
