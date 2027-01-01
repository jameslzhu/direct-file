# Tax-year overlays

The engine uses the Direct File tax XML for TY2024. For another supported year, each XML file in `engine/years/<year>/` replaces the same-named base module and must define exactly the same fact paths. Under J9, rule modules share named constants from `tax/yearConstants.xml`, and the year’s `yearConstants.xml` overlay supplies the values for that year. [Design choice J9](../../docs/ARCHITECTURE.md#j9-year-overlays)
