import type {useProject} from '../hooks/useProject';

export type Project = ReturnType<typeof useProject>;
export type Optional<T> = ({available: true} & T) | {available: false; reason: string};
