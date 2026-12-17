import * as FileSystem from "expo-file-system/legacy";
import { libraryFiles } from "./library-files";

const root = FileSystem.documentDirectory!;
export const { read: readLibrary, write: writeLibrary } = libraryFiles({
  list: () => FileSystem.readDirectoryAsync(root),
  read: (name) => FileSystem.readAsStringAsync(root + name),
  write: (name, data) => FileSystem.writeAsStringAsync(root + name, data),
  move: (from, to) => FileSystem.moveAsync({ from: root + from, to: root + to }),
  remove: (name) => FileSystem.deleteAsync(root + name, { idempotent: true }),
});
