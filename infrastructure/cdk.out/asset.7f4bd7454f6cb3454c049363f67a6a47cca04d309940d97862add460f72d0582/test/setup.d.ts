declare global {
    namespace jest {
        interface Matchers<R> {
            toBeWithinRange(floor: number, ceiling: number): R;
            toBeValidUrl(): R;
        }
    }
}
export {};
//# sourceMappingURL=setup.d.ts.map