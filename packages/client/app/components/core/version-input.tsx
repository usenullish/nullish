import { useState } from "react";

export const VersionInput = ({ version: currentVersion }: { version: number }) => {
  // The version at the time the form was opened. A live update must not replace it, otherwise saving
  // would silently overwrite the change of someone else.
  const [version] = useState(currentVersion);

  return <input type="hidden" name="version" value={version} />;
};
