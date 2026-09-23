module.exports = {
    version: '0.9.55',
    description: 'Add sipa_version to sipa.json',
    migrate: (context) => {
        // sipa_version is written by the runner after this migration succeeds.
        // Nothing else to do — this migration exists to bootstrap the field
        // in projects created before 0.9.55.
        //
        // context.project_root   absolute path of the user project
        // context.base_app_path  absolute path of the app dir inside the project
        // context.sipa_config    parsed sipa.json (mutable)
        // context.tools          SipaCliTools
        // context.index_manager  SipaCliIndexManager
    }
};
