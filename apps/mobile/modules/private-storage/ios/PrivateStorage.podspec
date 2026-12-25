Pod::Spec.new do |s|
  s.name           = 'PrivateStorage'
  s.version        = '1.0.0'
  s.summary        = 'Keeps notes, photos and recordings out of device backups'
  s.author         = 'My Happy Jar'
  s.homepage       = 'https://github.com/sid-talesara/myhappyjar'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '15.1' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.swift'
end
