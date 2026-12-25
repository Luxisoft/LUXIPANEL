// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

/** Small choice of a module that stays on this phone. */
export function useStoredPreference(key: string, initial: string): [string, (value: string) => void] {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    let live = true;
    void AsyncStorage.getItem(`lxp-pref:${key}`).then(saved => { if (live && saved !== null) setValue(saved); }).catch(() => undefined);
    return () => { live = false; };
  }, [key]);
  return [value, next => { setValue(next); void AsyncStorage.setItem(`lxp-pref:${key}`, next).catch(() => undefined); }];
}
