import { useReducer } from "react";
import {
  initialWorkspaceState,
  workspaceReducer,
} from "../state/workspace-state.js";

export function useWorkspaceState() {
  const [state, dispatch] = useReducer(
    workspaceReducer,
    initialWorkspaceState,
  );

  return { state, dispatch };
}
